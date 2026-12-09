import { SQSBatchItemFailure, SQSHandler } from "aws-lambda";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { Order } from "../shared/types";
import { createDDbDocClient } from "../shared/db";

const ddbDocClient = createDDbDocClient();

export const handler: SQSHandler = async (event) => {
  const batchItemFailures: SQSBatchItemFailure[] = [];

  for (const record of event.Records) {
    try {
      const notification = JSON.parse(record.body);
      const order = JSON.parse(notification.Message) as Order;

      await ddbDocClient.send(new PutCommand({
        TableName: process.env.TABLE_NAME,
        Item: { ...order, timeStamp: new Date().toString() },
        ConditionExpression: "attribute_not_exists(orderId)",
      }));
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        continue;
      }

      console.error("Failed to process order", record.messageId, error);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
