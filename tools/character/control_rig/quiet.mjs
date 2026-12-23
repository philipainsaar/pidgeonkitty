/** Imported first: hides the notices some libraries print on every start. */
process.removeAllListeners("warning"); process.on("warning", () => {});
