# CipherChat - End-to-End Encrypted Messaging

CipherChat is a secure, end-to-end encrypted (E2EE) chat application that ensures only the communicating users can read the messages. By utilizing asymmetric cryptography, it prevents eavesdroppers—including internet providers and hackers—from deciphering communications.

## Features

- **End-to-End Encryption**: Messages are encrypted on the sender's device and decrypted only on the recipient's device.
- **RSA Cryptography**: Uses the RSA-2048 algorithm for secure key exchange and message encryption.
- **Web Workers**: Encryption tasks are handled in a separate thread to ensure a smooth UI experience.
- **Room-Based Chat**: Users can join specific rooms for private conversations.
- **Real-Time Communication**: Built with Socket.io for instantaneous message delivery.

## Security Overview

CipherChat implements the RSA algorithm for asymmetric encryption. 

1.  **Key Generation**: Upon connecting, each user generates a 2048-bit RSA key pair (public and private).
2.  **Key Exchange**: The public key is shared with the other user in the room, while the private key remains securely in the browser's memory.
3.  **Encryption**: Messages are encrypted using the recipient's public key before being sent over the network.
4.  **Decryption**: The recipient uses their private key to decrypt the received message.

As the private keys never leave the user's device, even the server cannot access the content of the messages.

## Tech Stack

- **Backend**: Node.js, Express
- **Real-Time**: Socket.io
- **Frontend**: Vue.js (v2), Tailwind CSS
- **Cryptography**: JSEncrypt

## Getting Started

### Prerequisites

- **Node.js** (v18 or higher)
- **npm** or **pnpm**

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd E2EE-Secure-Chat
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Usage

1. Start the server:
   ```bash
   npm start
   ```

2. Open `http://localhost:3000` in two separate browser windows or tabs.

3. Enter a room name (e.g., `123`) in both tabs to join the same room.

4. Once both users are connected, their public keys will be exchanged automatically, and you can begin chatting securely.

## Technical Details

### Room Management
The server manages chat rooms with a limit of two participants per room to ensure a direct peer-to-peer encrypted session. If a third user attempts to join, they are rejected to maintain the security of the session.

### Hybrid Encryption (Future)
Currently, RSA is used directly for message encryption, which limits message size to approximately 245 characters for RSA-2048. Future updates will implement hybrid encryption (using AES for the message and RSA for the AES key) to support larger data transfers.

## License

This project is licensed under the MIT License.
