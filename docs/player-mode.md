# Studio player mode

New projects require a choice before the composer opens. A `?prompt=` link fills the composer after selection and never submits it. The choice is fixed for the project, including restores and copies. Existing Studio data without a choice defaults to singleplayer.

The local prompt interpreter and cloud project payload use `playerMode` separately from gameplay and chat modes. Singleplayer carries `maxPlayers: 1`. Multiplayer has no approved capacity. The account API must preserve the choice on create, update, list, versions, duplicate and restore. Studio rejects a mismatched write response.

Both previews run locally with one human. The Kern player requests storage only. Forma generates scene content. Studio has no connected Sandbox generation endpoint or room runtime. A future Sandbox integration must send the project field on initial generation and keep it fixed on edits. Online play requires a supported runtime, verified capacity and a compatible SDK release before enabling joins, invitations or party starts.

Run `npm test` for normalization, legacy data and the account adapter fixture. Run `npm run test:workflow` for the local browser flow including a prefilled prompt, history and copies.
