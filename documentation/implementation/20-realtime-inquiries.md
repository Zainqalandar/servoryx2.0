# Live inquiry events and reconnect

Socket.IO 4.8.4 attaches to the existing HTTP listener at `/socket.io/`.
The mobile client uses the configured API origin and WebSocket transport.
Deployment proxies must forward the upgrade and preserve the public Host, or
list the public Origin in `CORS_ORIGINS`. HTTPS API origins use WSS in release
builds. Origin checks allow the server's own origin, explicitly configured
origins, and clients that omit Origin. The gateway still requires the bearer
access token on every connection. Android's React Native WebSocket sends a
same-host Origin. See [React Native connection setup](https://socket.io/how-to/use-with-react-native)
and [shared HTTP server initialization](https://socket.io/docs/v4/server-initialization/#with-an-http-server).

## Contract

Send Socket.IO handshake auth as `{ token: "<access token>" }`. The token stays
out of the request URL. The gateway validates its expiry, account status,
current installation session family, and disconnection limits. Client events
take one payload and one acknowledgement callback.

| Direction | Event | Payload and behavior |
| --- | --- | --- |
| Client → server | `inquiry:join` | `{ inquiryId }`. The account must pass the same read policy as inquiry detail. Replaces the previous room on the connection. |
| Client → server | `inquiry:leave` | `{ inquiryId }`. Releases the matching room on this connection. Disconnect also releases it. |
| Server → client | `inbox:changed` | No payload. A saved message triggers a refresh for authorized inbox sockets, including a new discussion with no open room. |
| Server → client | `inbox:access-changed` | No payload. A change to the account’s grants or membership invalidates the cached scope and chat queries. |
| Server → client | `message:committed` | Saved `InquiryMessage` DTO, including server timestamp and restricted asset references. Each recipient passes current session and inquiry policy checks. |
| Server → client | `inquiry:access-changed` | `{ inquiryId }` for a room the socket already held. The server removes the room and the app drops private chat data and refreshes scope. |
| Server → client | `session:ended` | `{ code }` with `ACCESS_EXPIRED`, `SESSION_INVALID` or `ACCOUNT_BLOCKED`. The server closes the connection and the app uses the existing session refresh path. |

A successful acknowledgement is `{ ok: true }`. A rejection is
`{ ok: false, code }`. Codes are `INVALID_REQUEST`, `INQUIRY_UNAVAILABLE`,
`UNAVAILABLE` or one of the session codes above. A missing inquiry and an
inquiry outside the current scope have the same rejection. A rejected
handshake reports a session code or `UNAVAILABLE` in `connect_error.data.code`.

Grant changes retire affected rooms after the authorization transaction.
Logout and refresh replay close the revoked installation's sockets. Idle
connections are checked every 10 seconds, and every message delivery checks
fresh authorization. Room membership is a delivery filter. The REST
create/send success path publishes only after its transaction completes and
only for the new saved record. Shutdown disconnects live sessions before
draining HTTP and closing MongoDB.

## Recovery

The foreground Messages badge uses a connection without a joined room. For a
committed message the server identifies the customer, owner and active company
members, then checks each candidate connection against the current session and
inquiry read policy. The hint carries no identifier, preview or unread count.
The app reloads scoped REST data on the hint and on reconnect. The badge also
rechecks its total every minute while enabled. Other discussions in the same
branch can therefore update while one inquiry room is open.

Read the current history via
`GET /api/v1/inquiries/{inquiryId}/messages` and retain `data.syncCursor`
from its newest saved message. After a disconnect, rejoin and request
`?after=<syncCursor>&limit=50`. Follow `page.nextCursor` as the next
`after` value until it is null. Forward pages are oldest first and have
the same read authorization as ordinary, newest-first history. `after`
and the older-history `cursor` cannot be combined. A message's server
position increases inside the same per-inquiry transaction that saves the
message, so a late concurrent commit cannot fall behind an issued checkpoint.

The app closes its subscription on conversation blur, background, offline,
logout and scope changes. It reconnects with a fresh access token as appropriate.
Foreground and reconnect fetch from the REST checkpoint. Live packets merge
by saved ID and leave that checkpoint at the last REST-confirmed position.
The original REST send and its stable retry key remain the write path.
Socket.IO events are transient and can be missed or repeated. See the
[Socket.IO disconnection behavior](https://socket.io/docs/v4/tutorial/handling-disconnections).

The in-memory gateway targets the single shared API process. The persisted
pending-event worker and push delivery follow in P17.
