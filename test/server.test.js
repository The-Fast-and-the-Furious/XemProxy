import { afterAll, beforeAll, describe, expect, it } from "vitest";
import axios, { AxiosError } from "axios";
import fs from "fs";
import os from "os";
import path from "path";
import createServer from "../src/server.js";

const files = {
    "config.yml": fs.readFileSync(new URL("../config.yml", import.meta.url), "utf-8"),
    "package.json": "{\"name\":\"xemproxy-secret-probe\"}",
    "node_modules/probe/package.json": "{\"name\":\"probe\"}"
};

// thexem.info is the only network boundary: answer like upstream does
const upstreamRequests = [];
let upstreamHavemap = ["1001"];
const fakeUpstream = config => {
    upstreamRequests.push(config.url);

    if (config.url.startsWith("https://thexem.info/map/havemap")) {
        return Promise.resolve({
            data: JSON.stringify({ result: "success", data: upstreamHavemap, message: "" }),
            status: 200,
            statusText: "OK",
            headers: { "content-type": "application/json" },
            config,
            request: {}
        });
    }

    const response = {
        data: "not found",
        status: 404,
        statusText: "Not Found",
        headers: { "content-type": "text/html; charset=UTF-8" },
        config,
        request: {}
    };
    return Promise.reject(new AxiosError("Request failed with status code 404", AxiosError.ERR_BAD_REQUEST, config, {}, response));
};

let appDir = "";
let server = null;
let baseUrl = "";
let originalAdapter = null;

beforeAll(async () => {
    appDir = fs.mkdtempSync(path.join(os.tmpdir(), "xemproxy-"));
    for (const [name, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(appDir, name)), { recursive: true });
        fs.writeFileSync(path.join(appDir, name), content);
    }

    originalAdapter = axios.defaults.adapter;
    axios.defaults.adapter = fakeUpstream;

    server = createServer(appDir).listen(0);
    await new Promise(resolve => {
        server.once("listening", resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
    axios.defaults.adapter = originalAdapter;

    if (server) {
        await new Promise(resolve => {
            server.close(resolve);
        });
    }

    fs.rmSync(appDir, { recursive: true, force: true });
});

describe("files next to the app", () => {
    it.each(Object.keys(files))("/%s is not served from the app folder", async name => {
        const response = await fetch(`${baseUrl}/${name}`);
        const body = await response.text();

        expect(body).not.toBe(files[name]);
        expect(response.status).toBe(404);
    });
});

describe("proxied thexem.info routes", () => {
    it("merges the configured shows into the upstream havemap response", async () => {
        const response = await fetch(`${baseUrl}/map/havemap?origin=tvdb`);
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toMatch(/^application\/json/);
        expect(body.data).toEqual(["1001", "77715"]);
        expect(upstreamRequests).toContain("https://thexem.info/map/havemap?origin=tvdb");
    });

    it("lists a configured show only once when upstream already has it", async () => {
        upstreamHavemap = ["1001", "77715"];

        try {
            const response = await fetch(`${baseUrl}/map/havemap?origin=tvdb`);
            const body = await response.json();

            expect(body.data).toEqual(["1001", "77715"]);
        } finally {
            upstreamHavemap = ["1001"];
        }
    });
});
