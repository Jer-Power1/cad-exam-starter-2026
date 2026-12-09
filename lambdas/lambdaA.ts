import { SNSHandler } from "aws-lambda";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { DBEventItem, Event, EventType, VenueType } from "../shared/types";
import { createDDbDocClient } from "../shared/db";

const ddbDocClient = createDDbDocClient();

export const handler: SNSHandler = async (event) => {
  for (const { Sns } of event.Records) {
    const { id, title, capacity, ticketPrice } = JSON.parse(Sns.Message) as Event;
    const item: DBEventItem = {
      id,
      title,
      capacity,
      ticketPrice,
      venueType: Sns.MessageAttributes.venue_type.Value as VenueType,
      eventType: Sns.MessageAttributes.event_type.Value as EventType,
    };

    await ddbDocClient.send(new PutCommand({
      TableName: process.env.TABLE_NAME,
      Item: item,
    }));
  }
};
