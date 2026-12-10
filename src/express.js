import path from "path";
import { fileURLToPath } from "url";
import createServer from "./server.js";
import versions from "./version.js";

// eslint-disable-next-line no-underscore-dangle
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// eslint-disable-next-line no-process-env
const port = process.env.PORT || 8111;

createServer(__dirname).listen(port, err => {
    console.log(`XemProxy version ${versions.GLOBAL_VERSION}`);
    console.log("Listening on port " + port);
    if (err) {
        console.error(err);
    }
});
