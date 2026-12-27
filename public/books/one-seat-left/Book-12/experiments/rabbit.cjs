// Book 12, pages 4–5. Use the supplied launcher to get an empty local broker.
const amqp = require("amqplib");
const assert = require("node:assert/strict");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      return await amqp.connect("amqp://127.0.0.1");
    } catch (error) {
      if (i === 59) throw error;
      await sleep(750);
    }
  }
}

async function main() {
  const connection = await connect();
  try {
    console.log("RabbitMQ", connection.connection.serverProperties.version);
    const publisher = await connection.createConfirmChannel();
    const exchange = "mainhall";
    const queueOptions = { durable: true, arguments: { "x-queue-type": "quorum" } };
    await publisher.assertExchange(exchange, "direct", { durable: true });

    async function bind(name) {
      await publisher.assertQueue(name, queueOptions);
      await publisher.bindQueue(name, exchange, "ticket.sold");
    }
    async function ready() {
      const mail = await publisher.checkQueue("mail");
      const sales = await publisher.checkQueue("sales");
      return [mail.messageCount, sales.messageCount];
    }

    // Both bindings exist when E42 arrives. They receive independent copies.
    await bind("mail");
    await bind("sales");
    const returned = [];
    publisher.on("return", message => returned.push(message.properties.messageId));
    async function publish(key, eventId) {
      publisher.publish(exchange, key, Buffer.from(eventId), {
        messageId: eventId, persistent: true, mandatory: true
      });
      await publisher.waitForConfirms();
    }
    await publish("ticket.sold", "E42");
    assert.deepEqual(await ready(), [1, 1]);
    console.log("Published E42. Ready [mail, sales]", await ready());

    // Receive the mail copy, then lose the channel before acknowledging it.
    const worker = await connection.createChannel();
    await worker.prefetch(1);
    const first = await new Promise((resolve, reject) => {
      worker.consume("mail", message => {
        if (message) resolve(message);
        else reject(new Error("Consumer cancelled"));
      }, { noAck: false }).catch(reject);
    });
    assert.equal(first.fields.redelivered, false);
    console.log("E42 is in flight. Ready [mail, sales]", await ready());
    await worker.close();

    // Use a fresh channel to see the requeued delivery and finish it.
    const replacement = await connection.createChannel();
    let retry;
    for (let i = 0; i < 50 && !retry; i++) {
      retry = await replacement.get("mail", { noAck: false });
      if (!retry) await sleep(100);
    }
    assert.ok(retry, "E42 did not reappear");
    assert.equal(retry.content.toString(), "E42");
    assert.equal(retry.fields.redelivered, true);
    console.log("The replacement received E42. Redelivered", retry.fields.redelivered);
    replacement.ack(retry);
    await replacement.close();
    assert.deepEqual(await ready(), [0, 1]);
    console.log("After ACK. Ready [mail, sales]", await ready());

    // Adding a binding cannot copy a past publish out of another queue.
    await bind("late");
    const late = await publisher.get("late", { noAck: false });
    assert.equal(late, false);
    console.log("Newly bound queue received the old sale", Boolean(late));

    // A mandatory return comes before the publish confirmation.
    await publish("ticket.typo", "E44");
    assert.deepEqual(returned, ["E44"]);
    console.log("No binding matched. Returned and then confirmed", returned);
    await publisher.close();
  } finally {
    await connection.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
