// Book 12, pages 6–7. Use the supplied launcher to get a fresh broker.
const { Kafka, logLevel } = require("kafkajs");
const assert = require("node:assert/strict");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const kafka = new Kafka({
  clientId: "box-office",
  brokers: ["127.0.0.1:9092"],
  logLevel: logLevel.ERROR
});
const admin = kafka.admin();
const topic = "sales";
const partition = 1;

async function checkpoint(groupId) {
  const [result] = await admin.fetchOffsets({ groupId, topics: [topic] });
  return result.partitions.find(item => item.partition === partition).offset;
}

async function startAt17(groupId) {
  await admin.setOffsets({ groupId, topic, partitions: [{ partition, offset: "17" }] });
}

// Fetch a batch. Deliberately handle only its first record before disconnecting.
// The test disables automatic commits so a restart exposes exactly what we saved.
async function readOne(groupId, save) {
  const reader = kafka.consumer({ groupId, sessionTimeout: 10000, heartbeatInterval: 1500 });
  await reader.connect();
  try {
    await reader.subscribe({ topic, fromBeginning: true });
    let first, failure;
    await reader.run({
      autoCommit: false,
      eachBatchAutoResolve: false,
      eachBatch: async ({ batch }) => {
        if (first || failure || batch.partition !== partition || !batch.messages.length) return;
        const record = batch.messages[0];
        try {
          if (save) {
            const next = (BigInt(record.offset) + 1n).toString();
            await reader.commitOffsets([{ topic, partition, offset: next }]);
          }
          first = [record.offset, record.value.toString()];
        } catch (error) {
          failure = error;
        }
      }
    });
    for (let i = 0; i < 200 && !first && !failure; i++) await sleep(100);
    if (failure) throw failure;
    assert.ok(first, "Timed out waiting for partition 1");
    console.log(groupId, save ? "committed the next offset" : "left without a commit", first);
    return first;
  } finally {
    await reader.disconnect();
  }
}

async function main() {
  await admin.connect();
  try {
    await admin.createTopics({
      topics: [{ topic, numPartitions: 2, replicationFactor: 1 }],
      waitForLeaders: true
    });
    // Pin the partition for repeatable offsets. Real apps often let the key select it.
    // E25 starts at 0. E42 and E43 land at 17 and 18.
    const messages = Array.from({ length: 19 }, (_, i) => ({
      partition, key: i >= 17 ? "817" : String(800 + i), value: "E" + (25 + i)
    }));
    const producer = kafka.producer();
    await producer.connect();
    try {
      await producer.send({ topic, acks: -1, messages });
    } finally {
      await producer.disconnect();
    }
    await startAt17("mail");
    assert.equal(await checkpoint("mail"), "17");
    assert.deepEqual(await readOne("mail", false), ["17", "E42"]);
    assert.equal(await checkpoint("mail"), "17");
    assert.deepEqual(await readOne("mail", true), ["17", "E42"]);
    assert.equal(await checkpoint("mail"), "18");
    assert.deepEqual(await readOne("mail", false), ["18", "E43"]);

    // Brand-new readers can request the earliest retained offset or a chosen one.
    assert.deepEqual(await readOne("reports", false), ["0", "E25"]);
    await startAt17("rebuild");
    assert.deepEqual(await readOne("rebuild", true), ["17", "E42"]);
    assert.equal(await checkpoint("mail"), "18");
    console.log("Mail checkpoint after independent replay", await checkpoint("mail"));
  } finally {
    await admin.disconnect();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
