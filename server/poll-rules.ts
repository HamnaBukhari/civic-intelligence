export type PollForVote = {
  status: string;
  options: string[];
};

export type PollVoteValidation =
  | { ok: true }
  | { ok: false; status: 400 | 409; error: string };

export function validatePollVote(poll: PollForVote, optionIndex: number): PollVoteValidation {
  if (poll.status !== "open") {
    return {
      ok: false,
      status: 409,
      error: "This poll is closed and no longer accepting votes",
    };
  }

  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
    return { ok: false, status: 400, error: "Invalid option" };
  }

  return { ok: true };
}
