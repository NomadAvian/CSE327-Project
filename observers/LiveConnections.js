// Keeps track of the browsers that are connected right now (Server-Sent Events),
// so a follower who is online sees a notification immediately.
// The notification is also saved in the database, so offline followers
// see it the next time they open the app.
//
// This map lives in the memory of ONE server process. With several server
// processes you would need a shared channel (for example Redis pub/sub).

const connections = new Map(); // userId -> Set of response objects

export const LiveConnections = {
  add(userId, res) {
    const key = Number(userId);
    if (!connections.has(key)) connections.set(key, new Set());
    connections.get(key).add(res);
  },

  remove(userId, res) {
    const key = Number(userId);
    const set = connections.get(key);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) connections.delete(key);
  },

  // One user can have several tabs open, so send to every connection they have.
  send(userId, eventName, data) {
    const set = connections.get(Number(userId));
    if (!set) return 0;
    const message = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) res.write(message);
    return set.size;
  },

  isOnline(userId) {
    return connections.has(Number(userId));
  },
};
