"use client";

import React, { useState, useEffect, useRef } from "react";
import "./globals.css";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";


// import { createFFmpeg, fetchFile } from '@ffmpeg/ffmpeg';
// const ffmpeg = createFFmpeg({ log: true });

function App() {
  const ffmpegRef = useRef(new FFmpeg());

  const [ready, setReady] = useState(false);
  const [video, setVideo] = useState<File | null | undefined>(null);
  const [gif, setGif] = useState();

  useEffect(() => {
    const load = async () => {
      const baseURL =
        "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";
      const ffmpeg = ffmpegRef.current;
      ffmpeg.on("log", ({ message }) => {
        console.log(message);
      });
      // toBlobURL is used to bypass CORS issue, urls with the same
      // domain can be used directly.
      await ffmpeg.load({
        coreURL: await toBlobURL(
          `${baseURL}/ffmpeg-core.js`,
          "text/javascript",
        ),
        wasmURL: await toBlobURL(
          `${baseURL}/ffmpeg-core.wasm`,
          "application/wasm",
        ),
      });
      setReady(true);
    };
    load();
  }, []);

  const convertToGif = async () => {
    // Write the file to memory
    const ffmpeg = ffmpegRef.current;

    const d = await ffmpeg.writeFile("test.mp4", await fetchFile(video!));

    console.log(d);

    // Run the FFMpeg command
    await ffmpeg.exec([
      "-i",
      "test.mp4",
      "-t",
      "2.5",
      "-ss",
      "2.0",
      "-f",
      "gif",
      "out.gif",
    ]);

    // Read the result
    const data = await ffmpeg.readFile("out.gif");

    // Create a URL
    const url = URL.createObjectURL(
      new Blob([data.buffer], { type: "image/gif" }),
    );
    setGif(url);
  };

  return ready ? (
    <div className="App">
      {video && (
        <video controls width="250" src={URL.createObjectURL(video)}></video>
      )}

      <input type="file" onChange={(e) => setVideo(e.target.files?.item(0))} />

      <h3>Result</h3>

      <button onClick={convertToGif}>Convert</button>

      {gif && <img src={gif} width="250" alt="kdfdf" />}
    </div>
  ) : (
    <p>Loading...</p>
  );
}

export default App;
