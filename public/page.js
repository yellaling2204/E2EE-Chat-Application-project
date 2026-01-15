/** The core Vue instance controlling the UI */
const vm = new Vue({
  el: "#vue-instance",
  data() {
    return {
      cryptWorker: null,
      socket: null,
      originPublicKey: null,
      destinationPublicKey: null,
      messages: [],
      notifications: [],
      currentRoom: null,
      pendingRoom: Math.floor(Math.random() * 1000),
      draft: "",
    };
  },
  async created() {
    this.addNotification("Welcome! Generating a new keypair now.");

    // Initialize crypto webworker thread
    this.cryptWorker = new Worker("crypto-worker.js");

    // Generate keypair and join default room
    this.originPublicKey = await this.getWebWorkerResponse("generate-keys");
    this.addNotification(
      `Keypair Generated - ${this.getKeySnippet(this.originPublicKey)}`
    );

    // Initialize socketio
    this.socket = io();
    this.setupSocketListeners();
  },
  methods: {
    /** Setup Socket.io event listeners */
    setupSocketListeners() {
      // Automatically join default room on connect
      this.socket.on("connect", () => {
        this.addNotification("Connected To Server.");
        this.joinRoom();
      });

      // Notify user that they have lost the socket connection
      this.socket.on("disconnect", () =>
        this.addNotification("Lost Connection")
      );

      // Decrypt and display message when received
      this.socket.on("MESSAGE", async (message) => {
        if (message.recipient === this.originPublicKey) {
          const decryptedText = await this.getWebWorkerResponse(
            "decrypt",
            message.text
          );
          const enrichedMessage = Object.assign(
            {},
            message,
            {
              text: decryptedText,
              timestamp: message.timestamp || new Date().toISOString(),
            }
          );
          this.addMessage(enrichedMessage);
        }
      });

      // When a user joins the current room, send them your public key
      this.socket.on("NEW_CONNECTION", () => {
        this.addNotification("Another user joined the room.");
        this.sendPublicKey();
      });

      // Broadcast public key when a new room is joined
      this.socket.on("ROOM_JOINED", (newRoom) => {
        this.currentRoom = newRoom;
        this.addNotification(`Joined Room - ${this.currentRoom}`);
        this.sendPublicKey();
      });

      // Save public key when received
      this.socket.on("PUBLIC_KEY", (key) => {
        this.addNotification(
          `Public Key Received - ${this.getKeySnippet(key)}`
        );
        this.destinationPublicKey = key;
      });

      // Clear destination public key if other user leaves room
      this.socket.on("USER_DISCONNECTED", () => {
        if (this.destinationPublicKey) {
          this.addNotification(
            `User disconnected - ${this.getKeySnippet(this.destinationPublicKey)}`
          );
        } else {
          this.addNotification("User disconnected.");
        }
        this.destinationPublicKey = null;
      });

      // Notify user that the room they are attempting to join is full
      this.socket.on("ROOM_FULL", () => {
        this.addNotification(`Cannot join ${this.pendingRoom}, room is full`);

        // Join a random room as a fallback
        this.pendingRoom = Math.floor(Math.random() * 1000);
        this.joinRoom();
      });

      // Notify room that someone attempted to join
      this.socket.on("INTRUSION_ATTEMPT", () => {
        this.addNotification("A third user attempted to join the room.");
      });
    },

    /** Encrypt and emit the current draft message */
    async sendMessage() {
      const trimmedDraft = this.draft.trim();
      if (!trimmedDraft) {
        this.draft = "";
        return;
      }

      let message = Immutable.Map({
        text: trimmedDraft,
        recipient: this.destinationPublicKey,
        sender: this.originPublicKey,
        timestamp: new Date().toISOString(),
      });

      this.draft = "";
      this.addMessage(message.toObject());

      if (this.destinationPublicKey) {
        const encryptedText = await this.getWebWorkerResponse("encrypt", [
          message.get("text"),
          this.destinationPublicKey,
        ]);

        if (!encryptedText) {
          this.addNotification(
            "Error: Encryption failed. Message might be too long for RSA-2048."
          );
          return;
        }

        const encryptedMsg = message.set("text", encryptedText);
        this.socket.emit("MESSAGE", encryptedMsg.toObject());
      } else {
        this.addNotification(
          "Waiting for another user to join before delivering message."
        );
      }
    },

    /** Join the specified chatroom */
    joinRoom() {
      const targetRoom = String(this.pendingRoom || "").trim();
      if (
        !this.originPublicKey ||
        !targetRoom ||
        targetRoom === this.currentRoom
      ) {
        this.pendingRoom = targetRoom;
        return;
      }

      this.pendingRoom = targetRoom;
      this.addNotification(`Connecting to Room - ${this.pendingRoom}`);
      this.messages = [];
      this.destinationPublicKey = null;
      this.socket.emit("JOIN", this.pendingRoom);
    },

    /** Add message to UI, and scroll the view to display the new message. */
    addMessage(message) {
      const enrichedMessage = Object.assign(
        {},
        { timestamp: new Date().toISOString() },
        message
      );
      this.messages.push(enrichedMessage);
      this.$nextTick(() => {
        this.autoscroll(this.$refs.chatContainer);
      });
    },

    /** Append a notification message in the UI */
    addNotification(message) {
      const timestamp = new Date().toLocaleTimeString();
      this.notifications.push({ message, timestamp });
      this.$nextTick(() => {
        this.autoscroll(this.$refs.notificationContainer);
      });
    },

    /** Post a message to the webworker, and return a promise that will resolve with the response.  */
    getWebWorkerResponse(messageType, messagePayload) {
      return new Promise((resolve, reject) => {
        // Generate a random message id to identify the corresponding event callback
        const messageId = Math.floor(Math.random() * 100000);

        // Post the message to the webworker
        this.cryptWorker.postMessage(
          [messageType, messageId].concat(messagePayload)
        );

        // Create a handler for the webworker message event
        const handler = function (e) {
          // Only handle messages with the matching message id
          if (e.data[0] === messageId) {
            // Remove the event listener once the listener has been called.
            e.currentTarget.removeEventListener(e.type, handler);

            // Resolve the promise with the message payload.
            resolve(e.data[1]);
          }
        };

        // Assign the handler to the webworker 'message' event.
        this.cryptWorker.addEventListener("message", handler);
      });
    },

    /** Emit the public key to all users in the chatroom */
    sendPublicKey() {
      if (this.originPublicKey) {
        this.socket.emit("PUBLIC_KEY", this.originPublicKey);
      }
    },

    formatTimestamp(value) {
      if (!value) {
        return "";
      }
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) {
        return "";
      }
      return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    },

    /** Get key snippet for display purposes */
    getKeySnippet(key) {
      return key.slice(400, 416);
    },

    /** Copy text to clipboard */
    copyToClipboard(text) {
      if (!text) return;
      navigator.clipboard.writeText(text).then(() => {
        this.addNotification("Copied to clipboard!");
      }).catch(err => {
        this.addNotification("Failed to copy: " + err);
      });
    },

    /** Autoscoll DOM element to bottom */
    autoscroll(element) {
      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    },
  },
});
