import { DynamoDBStreamHandler } from "aws-lambda";
import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import { Order } from "../shared/types";
import { createDDbDocClient } from "../shared/db";

const ddbDocClient = createDDbDocClient();

export const handler: DynamoDBStreamHandler = async (event) => {
  for (const record of event.Records) {
    if (record.eventName !== "INSERT" || !record.dynamodb?.NewImage) {
      continue;
    }

    const order = unmarshall(
      record.dynamodb.NewImage as Parameters<typeof unmarshall>[0],
    ) as Order;
    const { eventId, quantity } = order.detail;

    try {
      // Mark the order and increment the event in the same transaction.
      await ddbDocClient.send(new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: process.env.ORDERS_TABLE_NAME,
              Key: { orderId: order.orderId },
              ConditionExpression: "attribute_exists(orderId) AND attribute_not_exists(ticketsCounted)",
              UpdateExpression: "SET ticketsCounted = :counted",
              ExpressionAttributeValues: { ":counted": true },
            },
          },
          {
            Update: {
              TableName: process.env.EVENTS_TABLE_NAME,
              Key: { id: eventId },
              ConditionExpression: "attribute_exists(id)",
              UpdateExpression: "ADD ticketsSold :quantity",
              ExpressionAttributeValues: { ":quantity": quantity },
            },
          },
        ],
      }));
    } catch (error) {
      if (error instanceof TransactionCanceledException
        && error.CancellationReasons?.[0]?.Code === "ConditionalCheckFailed") {
        // Another invocation counted the order, or the order was deleted.
        continue;
      }

      console.error("Failed to count tickets for order", order.orderId, error);
      const sequenceNumber = record.dynamodb.SequenceNumber;
      if (!sequenceNumber) {
        throw error;
      }

      return { batchItemFailures: [{ itemIdentifier: sequenceNumber }] };
    }
  }

  return { batchItemFailures: [] };
};
