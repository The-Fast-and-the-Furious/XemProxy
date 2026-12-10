import express from "express";
import compression from "compression";
import nocache from "nocache";
import app from "./app.js";

export default appDir => {
    const expressApp = express();

    // Middleware setup.
    expressApp.use(compression());
    expressApp.use(express.json());
    expressApp.use(express.urlencoded({ extended: false }));
    expressApp.use(nocache());

    // Handlers.
    expressApp.all("*", app(appDir));

    return expressApp;
};
