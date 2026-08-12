import { createRuntime } from "./runtime.js";

const port = Number(process.env.PORT ?? 3001);
const { app } = await createRuntime();
app.listen(port, () => {
  console.log(`Irrigation API listening at http://localhost:${port}`);
});
