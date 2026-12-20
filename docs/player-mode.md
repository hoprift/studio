# Studio player mode

New projects require a choice before the composer opens. A `?prompt=` link fills the composer after selection and never submits it. The choice is fixed for the project, including restores and copies. Existing Studio data without a choice defaults to singleplayer.

The local prompt interpreter and cloud project payload use `playerMode` separately from gameplay and chat modes. Singleplayer carries `maxPlayers: 1`. Multiplayer has no approved capacity. The account API must preserve the choice on create, update, list, versions, duplicate and restore. Studio rejects a mismatched write response.

Standard previews run locally with one human. The Kern player requests storage only. Forma generates scene content. A multiplayer project grants no platform seats. Online play requires a verified capacity and a compatible room service.

## Two-player development room

Start `npm run dev` and open http://127.0.0.1:5194/?local. Choose Multiplayer and generate a Collect or Dodge game. Select **Open local two-player room**, then **Invite**. Open the second-seat link in another local browser window. Both players can steer independently with the arrow keys or touch buttons. The local variant awards a point per catch or avoided spike, with no deduction for hits. First to ten or highest score after 30 seconds wins. Standalone previews keep their original scoring.

The Vite development server hosts up to twelve rooms on loopback. Each room has two temporary credentials and expires after three minutes. The invitation is a bearer credential for one seat. Share only the second-seat link and keep the host URL private. Reloading resumes the same seat while the game is active. The server accepts steering, simulates at a fixed step and sends Kern replicas. No account data, cloud invitations, project code or shared high scores enter this path. The endpoint and room entry are absent from production builds. This preview supports generated 2D modes only. The existing marker player and arbitrary Sandbox scripts remain separate.

Run `npm run test:rooms` to check two independent sessions, invalid seat rejection, motion replication, rejoin and a matching final result.

Run `npm test` for normalization, legacy data and the account adapter fixture. Run `npm run test:workflow` for the local browser flow including a prefilled prompt, history and copies.
