// Vercel serverless entry for Creator Studio.
// Vercel (@vercel/node) treats an exported Express app as the function
// handler. The frontend is served as static files from public/; all /api/*
// requests are rewritten here by vercel.json.
//
// Vercel limits that apply to this link (see README):
//  - No yt-dlp / ffmpeg on serverless → video download and transcription do
//    NOT run here. The app refuses downloads with a plain message.
//  - Disk is /tmp only and ephemeral → jobs/library and server-side keys
//    reset when the function sleeps. Keys also live in the owner's browser
//    (localStorage) and are sent as x-gemini-key / x-elevenlabs-key headers.
//  - OWNER_CODE must be set in Vercel environment variables; a generated
//    code would be lost on the next cold start, so none is generated here.
process.env.VERCEL = process.env.VERCEL || '1';
const { createApp } = require('../lib/app');

module.exports = createApp();
