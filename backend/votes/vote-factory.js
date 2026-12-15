// factory method pattern adn each creator builds one kind of vote
class Vote {
  value;
  message(user, note) {
    throw new Error('message() must be implemented');
  }
}

class Upvote extends Vote {
  value = 1;
  message(user, note) {
    return `Your note "${note}" was upvoted by ${user}`;
  }
}

class Downvote extends Vote {
  value = -1;
  message(user, note) {
    return `Your note "${note}" was downvoted by ${user}`;
  }
}

class VoteCreator {
  createVote() {
    throw new Error('createVote() must be implemented');
  }
}

class UpvoteCreator extends VoteCreator {
  createVote() {
    return new Upvote();
  }
}

class DownvoteCreator extends VoteCreator {
  createVote() {
    return new Downvote();
  }
}

const creators = {
  up: new UpvoteCreator(),
  down: new DownvoteCreator(),
};

export function getVoteCreator(type) {
  return Object.hasOwn(creators, type) ? creators[type] : null;
}