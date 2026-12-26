# Talk to Stars

Explore the universe in a browser. Search astronomical catalogues, fly to a result in 3D and inspect the observations behind the view.

**[Open the atlas](https://stars.cherrytea.dev/)** · [Run locally](#run-locally) · [Contribute](./CONTRIBUTING.md) · [What works in 1.2.0](./project/PROJECT_STATUS.md)

## Take your first flight

1. Search for **M1** in Navigator. Select the **Crab Nebula** and choose **Fly to**.
2. Orbit the nebula. From Earth you see a Hubble image. From the side you can explore the gas in three dimensions.
3. Open **Object** to see how measurements of the gas moving towards or away from us give the model its depth. [How the reconstruction works](./project/CRAB_NEBULA.md)

On a phone, tap an object or its label, then choose **Fly to**. Tap again to cycle through nearby targets, or hold and slide for a magnified view. Use **Center** to look at the selection, **System** to explore related objects and **←** to return to the previous view. Drag Navigator up for the full catalogue.

Want to start with a question? In **Navigator → Queries**, look for systems with exactly four confirmed planets. Pick a row, fly to the system and share the view. A catalogue can contain more confirmed planets than the scene currently draws. [How we count planets](./project/QUERY_DATA_CONTRACT.md)

With optional AI chat, ask “Show me the stars in Orion”. The planner turns your question into a structured query. The same browser worker that handles manual queries checks the request and computes the result. Inspect the trace to see how the answer was obtained.

## Run locally

Use Node.js 24 and pnpm 11. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local atlas](http://127.0.0.1:4173/lab/solar). Search, flight and local queries use bundled data and work without an account or API key. Only the [optional AI planner](./ai/AI_QUERY_CHAT.md) needs a server-side key.

## What the view means

The atlas combines **observations**, **quantities derived from measurements**, **illustrations** and **simulations**. A planet's orbit can come from catalogue data while its clouds are entirely illustrative. Visual mode enlarges some objects so you can find them. Switch to Scientific to compare physical scales. [Coverage and limitations](./project/PROJECT_STATUS.md#limitations)

## Help build the atlas

Found a missing name, an unclear label or a measurement that needs a better source? [Tell us what you found](./CONTRIBUTING.md#report-a-problem) or [try a first patch](./CONTRIBUTING.md#try-a-first-patch). You can contribute a reproducible observation, a test or a documentation fix without learning the renderer.

- [Choose a task](./CONTRIBUTING.md#choose-a-contribution) or browse the [open backlog](./project/PRODUCT_BACKLOG.md).
- [Follow an object through the code](./project/ARCHITECTURE.md) from a catalogue entry to a shared link.
- [Explore the documentation](./project/README.md) for data sources, visual models, AI and development guides.

Original code and documentation are available under the [MIT license](./LICENSE). Catalogues, images and other third-party materials retain [their own terms and credits](./project/THIRD_PARTY.md).
