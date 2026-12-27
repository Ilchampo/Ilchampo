# Book 12 · Live broker experiments

The [offline replay](../message-lab.html) works in a browser with no installation. Use these optional experiments if you want to see how RabbitMQ and Kafka behave on your own machine. They use synthetic event IDs and send no email.

## Before you run

Use Python 3.9 or later with Docker running Linux containers. Check `docker context show` and the server in `docker version` to make sure you are using your local development environment. Allow Docker two CPUs and at least 2 GB of available memory. Run the command from the Learning directory.

```sh
python3 Book-12/experiments/run.py both
```

In Windows PowerShell, use `py -3` in place of `python3`. Replace `both` with `rabbit` or `kafka` to run one test. The first run can take a few minutes to download images.

The launcher uses the active Docker context. It prepares the locked JavaScript dependencies in a disposable Node.js container using npm with install scripts disabled. Each broker runs alone with networking disabled apart from loopback. Its client shares that network. The probes publish no host ports and mount no host directories. No existing broker is used. The launcher stops its test containers when finished. Docker may keep downloaded images in its cache.

## RabbitMQ · Pages 4 and 5

Read [rabbit.cjs](rabbit.cjs). Search for `waitForConfirms`, `worker.close` and `replacement.ack`. Predict each queue’s ready count before you run the test.

| Observation | Mail ready | Sales ready |
| --- | --- | --- |
| One publish matches both bindings | 1 | 1 |
| Mail has a delivery in flight | 0 | 1 |
| Replacement acknowledges the redelivered message | 0 | 1 |

The ready counts match in the last two rows. What changed? The in-flight copy in row two still needs an acknowledgement. The test closes the first worker’s channel and checks the redelivery flag. It also checks a late binding and a mandatory publish with no route.

Try a variation on a copy of the scripts. Replace the key `ticket.typo` with `ticket.sold`. Predict which assertion will fail and why the other two queues can receive another copy.

## Kafka · Pages 6 and 7

Read [kafka.cjs](kafka.cjs). The producer pins partition 1 so that E42 always lands at offset 17. An ordinary consumer group reads one record from each fetched batch before disconnecting. Both automatic checkpointing and automatic batch resolution are disabled.

| Group | Saved start | First result | Saved after |
| --- | --- | --- | --- |
| mail | 17 | E42 | 17 |
| mail | 17 | E42 | 18 |
| mail | 18 | E43 | 18 |
| reports | No prior commit, earliest requested | E25 at 0 | No commit |
| rebuild | 17 | E42 | 18 |

Find the addition of one in `commitOffsets` and the line above it. Change the offset calculation in a copy and predict the next record. Restore it before repeating the original test.

## What was tested

The book’s observations used RabbitMQ 4.2.9 and Apache Kafka 4.2.2. The RabbitMQ 4.2 tag can select a newer patch. Both brokers are deliberately single-node and the Kafka topic uses one replica. These checks demonstrate message handling and progress. The replication examples in the book follow vendor documentation.

If a check fails, inspect the first assertion or setup error. Check that Docker is running and both the image registry and npm are reachable. A forced interruption can leave an unfinished test container. The launcher prints its unique name starting with `book12-` so you can identify it in Docker Desktop. Each invocation creates a fresh broker.
