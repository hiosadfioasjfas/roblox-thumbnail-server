const express = require("express");
const axios = require("axios");
const FormData = require("form-data");

const app = express();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.ROBLOX_API_KEY;

const cache = {};

app.get("/", (req, res) => {
    res.send("Thumbnail server is running.");
});

app.get("/upload/:videoId", async (req, res) => {

    try {

        const videoId = req.params.videoId;

        // Cached already?
        if (cache[videoId]) {

            return res.json({
                success: true,
                cached: true,
                assetId: cache[videoId]
            });
        }

        const thumbnailURL =
            `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;

        console.log("Downloading thumbnail...");

        const imageResponse = await axios.get(
            thumbnailURL,
            {
                responseType: "arraybuffer"
            }
        );

        console.log("Uploading to Roblox...");

        const form = new FormData();

        form.append("request", JSON.stringify({
            assetType: "Image",
            displayName: `YT_${videoId}`,
            description: "YouTube Thumbnail"
        }));

        form.append(
            "fileContent",
            imageResponse.data,
            `${videoId}.jpg`
        );

        const uploadResponse = await axios.post(
            "https://apis.roblox.com/assets/v1/assets",
            form,
            {
                headers: {
                    "x-api-key": API_KEY,
                    ...form.getHeaders()
                }
            }
        );

        const operationPath =
            uploadResponse.data.path;

        console.log(operationPath);

        let assetId = null;

        for (let i = 0; i < 20; i++) {

            await new Promise(r =>
                setTimeout(r, 3000)
            );

            const statusResponse = await axios.get(
                `https://apis.roblox.com/assets/v1/${operationPath}`,
                {
                    headers: {
                        "x-api-key": API_KEY
                    }
                }
            );

            const data = statusResponse.data;

            console.log(data);

            if (data.done) {

                assetId =
                    data.response?.assetId ||
                    data.response?.asset_id;

                break;
            }
        }

        if (!assetId) {

            return res.json({
                success: false,
                error: "Moderation timeout"
            });
        }

        cache[videoId] = assetId;

        res.json({
            success: true,
            assetId: assetId
        });

    } catch (err) {

        console.error(
            err.response?.data || err.message
        );

        res.json({
            success: false,
            error: err.message
        });
    }
});

app.listen(PORT, () => {
    console.log("Server started.");
});