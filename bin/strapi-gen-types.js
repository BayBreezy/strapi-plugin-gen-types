#!/usr/bin/env node
"use strict";

const { runCli } = require("../dist/server/index.js");

process.exitCode = runCli(process.argv.slice(2));
