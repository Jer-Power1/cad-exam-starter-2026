import { SNSEvent, SQSHandler } from "aws-lambda";

type FailedInvocation = {
  requestPayload?: SNSEvent;
  responsePayload?: { errorMessage?: string };
};

export const handler: SQSHandler = async (event) => {
  for (const record of event.Records) {
    let failure: FailedInvocation;
    try {
      failure = JSON.parse(record.body);
    } catch {
      console.log("Failed event", record.body);
      continue;
    }

    console.log("Failed event", JSON.stringify({
      event: failure?.requestPayload ?? record.body,
      reason: failure?.responsePayload?.errorMessage,
    }));
  }
};
