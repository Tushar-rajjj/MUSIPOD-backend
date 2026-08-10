import express from 'express';
import InnerTube from 'innertube.js';
import cors from 'cors'
import ytdlp from "yt-dlp-exec";
import { execFile } from "child_process";
import { promisify } from "util";
import { Innertube } from 'youtubei.js';

const app = express();
app.use(cors()); // Allows your React app to talk to this backend
app.use(express.json()); // Middleware to parse incoming JSON bodies

let searchTerm;
let query;
let videoId = "-3vUz7QPljM";
let artistId = 'UCptBkLZ6XRxoyn8SkUMc_Iw';
let playlistId = 'RDCLAK5uy_m-bR7vG5oOmC4f20xzaYbDggUHhssq1fE'
let browseId = 'MPREb_UIWMkZUNxc3';

const yt = new InnerTube();
const youtube = await Innertube.create();

async function fetchHome() {
    const homeData = await yt.ytmGetHomeData();
    homeData.contents?.singleColumnBrowseResultsRenderer?.tabs[0].tabRenderer.content.sectionListRenderer.contents.map((element) => {
        // delete element?.musicCarouselShelfRenderer?.trackingParams
        // delete element?.musicCarouselShelfRenderer?.itemSize
        // delete element?.musicCarouselShelfRenderer?.shelfId
        element?.musicCarouselShelfRenderer?.contents?.map((item) => {
            delete item.musicTwoRowItemRenderer.menu;
            delete item.musicTwoRowItemRenderer.aspectRatio;
            delete item.musicTwoRowItemRenderer.thumbnailOverlay;
            delete item.musicTwoRowItemRenderer.thumbnailCornerOverlay;
        })
    })

    return homeData;
}

async function fetchTop100() {
    const playlistData = await yt.ytmGetPlaylist("PL4fGSI1pDJn5oibdgJt8Hy0-dr2B7kSs2")
    // const jsonData = JSON.stringify(homeData, null, 2);
    playlistData.contents.twoColumnBrowseResultsRenderer.secondaryContents.sectionListRenderer.contents[0].musicPlaylistShelfRenderer.contents = playlistData.contents.twoColumnBrowseResultsRenderer.secondaryContents.sectionListRenderer.contents[0].musicPlaylistShelfRenderer.contents.slice(0, 15);

    playlistData.contents?.twoColumnBrowseResultsRenderer.secondaryContents.sectionListRenderer.contents[0].musicPlaylistShelfRenderer.contents.map((item) => {
        delete item?.musicResponsiveListItemRenderer?.menu
        delete item?.musicResponsiveListItemRenderer?.overlay
        delete item?.musicResponsiveListItemRenderer?.customIndexColumn
        delete item?.musicResponsiveListItemRenderer?.multiSelectCheckbox
        delete item?.musicResponsiveListItemRenderer?.fixedColumns
        delete item?.musicResponsiveListItemRenderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer.text.runs[0].navigationEndpoint
    })
    return playlistData;
}

async function fetchChart() {
    const browse = await yt.ytmBrowse({
        browseId: "FEmusic_charts",
    })

    browse.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents.shift();

    browse.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents.slice(0, 2).map((item) => {
        item?.musicCarouselShelfRenderer?.contents.map((elem) => {
            delete elem?.musicTwoRowItemRenderer?.menu
            delete elem?.musicTwoRowItemRenderer?.thumbnailOverlay
        })
    })

    return browse;
}

app.get("/home", async (req, res) => {
    try {
        // const homeData = fetchHome();
        // const top100Data = fetchTop100();
        // const chartData = fetchChart();
        const [homeData, top100Data, chartData] = await Promise.all([
            fetchHome(),
            fetchTop100(),
            fetchChart()
        ]);
        res.json({
            homeData: homeData.contents?.singleColumnBrowseResultsRenderer?.tabs[0].tabRenderer.content.sectionListRenderer.contents,
            top100Data: top100Data.contents?.twoColumnBrowseResultsRenderer.secondaryContents.sectionListRenderer.contents[0].musicPlaylistShelfRenderer.contents,
            chartData: chartData.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents
        });
    } catch (error) {
        console.error("Error fetching home data:", error);
        res.status(500).send("Error fetching home data");
    }
});

app.post('/home', (req, res) => {
    if (req.body.videoId) {
        videoId = req.body.videoId; // Accessing the string sent from React
    }
    if (req.body.artistId) {
        artistId = req.body.artistId;
    }
    if (req.body.browseId) {
        browseId = req.body.browseId;
    }
    if (req.body.playlistId) {
        playlistId = req.body.playlistId;
    }
    // Do something with the string without using a database
    // console.log(`Received videoId: ${videoId}`);
    // Respond back to React
    res.json({
        status: "Success",
        // message: `Server processed your string: "${videoId.toUpperCase()}"`
    });
});

app.post('/home/search', (req, res) => {
    if (req.body.searchTerm) {
        searchTerm = req.body.searchTerm; // Accessing the string sent from React
    }
    if (req.body.query) {
        query = req.body.query;
    }
    // searchTerm = req.body.searchTerm; // Accessing the string sent from React
    // Do something with the string without using a database
    console.log(`Received from frontend: ${searchTerm}`);
    // Respond back to React
    res.json({
        status: "Success",
        message: `Server processed your string: "${searchTerm}"`
    });
});

async function fetchSuggestion() {
    if (query !== undefined) {
        const suggestions = await youtube.getSearchSuggestions(query, {
            client: 'YTMUSIC'
        });
        return suggestions;
    } else return
}

app.get("/home/search", (req, res) => {
    fetchSuggestion().then(jsonData => {
        res.send(jsonData);
    }).catch(error => {
        console.error("Error fetching suggestion data:", error);
        res.status(500).send("Error fetching suggestion data");
    });
});

async function fetchSearch() {
    const searchData = await yt.ytmSearch({
        query: searchTerm,           // Search query
        // filter?: string,         // Optional: 'song', 'video', 'album', 'artist', 'playlist', 'all'
        // continuation?: string    // Optional: continuation token for pagination
    });
    let searchContent = searchData.contents?.tabbedSearchResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents
    searchContent = searchContent.splice(1);
    const jsonData = JSON.stringify(searchContent, null, 2);
    return jsonData;
}


app.get("/home/mobileSearchPage", (req, res) => {
    fetchSearch().then(jsonData => {
        res.send(jsonData);
    }).catch(error => {
        console.error("Error fetching home data:", error);
        res.status(500).send("Error fetching home data");
    });
});


app.post('/home/mobileSearchPage', (req, res) => {
    videoId = req.body.message; // Accessing the string sent from React
    // Do something with the string without using a database
    console.log(`Received videoId: ${videoId}`);
    // Respond back to React
    res.json({
        status: "Success",
        message: `Server processed your string: "${videoId.toUpperCase()}"`
    });
});


app.post('/home/playphone', (req, res) => {
    videoId = req.body.message; // Accessing the string sent from React
    // Do something with the string without using a database
    console.log(`Received videoId: ${videoId}`);
    // Respond back to React
    res.json({
        status: "Success",
        message: `Server processed your string: "${videoId.toUpperCase()}"`
    });
});

app.get("/home/searchPage", (req, res) => {
    fetchSearch().then(jsonData => {
        res.send(jsonData);
    }).catch(error => {
        console.error("Error fetching home data:", error);
        res.status(500).send("Error fetching searchPage data");
    });
});


app.post('/home/searchPage', (req, res) => {
    videoId = req.body.message; // Accessing the string sent from React

    // Do something with the string without using a database
    console.log(`Received videoId: ${videoId}`);
    // Respond back to React
    res.json({
        status: "Success",
        message: `Server processed your string: "${videoId.toUpperCase()}"`
    });
});

app.post('/home/artist', (req, res) => {
    artistId = req.body.artistId;
    console.log(`Received artistId: ${artistId}`);
    res.json({
        status: "Success",
        message: `Server processed your string: "${artistId}"`
    });
});

async function fetchArtist() {
    console.log(artistId);
    const browse = await yt.ytmBrowse({
        browseId: artistId,
    })
    return browse
}

app.get("/home/artist", async (req, res) => {
    try {
        const artistData = await fetchArtist();
        res.json({
            contents: artistData.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.contents,
            header: artistData.header.musicImmersiveHeaderRenderer,
            microformat: artistData.microformat.microformatDataRenderer
        });
    } catch (error) {
        console.error("Error fetching artist data:", error);
        res.status(500).send("Error fetching artist data");
    }
});

async function fetchPlaylist() {
    const playlist = await yt.ytmGetPlaylist(playlistId)
    // const continuousData = playlist.contents.twoColumnBrowseResultsRenderer.secondaryContents.sectionListRenderer.continuations[0].nextContinuationData.continuation

    // const playlistResults = await yt.ytmBrowse({
    //     browseId: playlistId,
    //     continuation: continuousData// Pass token here
    // });
    // const playlistData = { ...playlist, ...playlistResults.continuationContents };
    return playlist
}

// app.post('/home', (req, res) => {
//     playlistId = req.body.playlistId;
//     console.log(`Received playlistId: ${playlistId}`);
//     res.json({
//         status: "Success",
//         message: `Server processed your string: "${playlistId}"`
//     });
// });

app.get("/home/playlist", async (req, res) => {
    try {
        const playlistData = await fetchPlaylist();
        res.json({
            playlistData: playlistData,
        });
    } catch (error) {
        console.error("Error fetching playlist data:", error);
        res.status(500).send("Error fetching playlist data");
    }
});

async function fetchAlbum() {
    const album = await yt.ytmBrowse({
        browseId: browseId,
    });
    return album;
}

app.get("/home/album", async (req, res) => {
    try {
        const albumData = await fetchAlbum();
        res.json({
            albumData: albumData,
        });
    } catch (error) {
        console.error("Error fetching album data:", error);
        res.status(500).send("Error fetching album data");
    }
});

async function fetchSong() {
    // const songData = await yt.ytmGetSong('-3vUz7QPljM')
    const songData = await yt.ytmGetSong(videoId)
    // const jsonData = JSON.stringify(songData, null, 2);
    return songData;
}

const execFileAsync = promisify(execFile);

async function fetchSong1() {
    try {
        const { stdout } = await execFileAsync("yt-dlp", [
            // "--cookies-from-browser",
            // "chrome",
            "--extractor-args",
            "youtube:player_client=android",
            "--no-playlist",
            "--skip-download",
            "-J",
            `https://www.youtube.com/watch?v=${videoId}`,
        ]);

        // const stdout = await ytdlp(
        //     `https://www.youtube.com/watch?v=${videoId}`,
        //     {
        //         dumpSingleJson: true,
        //         noPlaylist: true,
        //         skipDownload: true,
        //     }
        // );

        const info = JSON.parse(stdout);

        // console.log("Title:", info.title);
        // console.log("Uploader:", info.uploader);
        // console.log("Duration:", info.duration, "seconds");
        // console.log(info)

        // const audioFormats = info.formats.filter(f => f.vcodec === "none");

        // console.table(
        //     audioFormats.map(f => ({
        //         format: f.format_id,
        //         ext: f.ext,
        //         abr: f.abr,
        //         codec: f.acodec
        //     }))
        // );

        delete info.heatmap;
        delete info.automatic_captions;
        delete info._format_sort_fields;
        delete info.formats;
        delete info.thumbnails;
        delete info.requested_downloads;
        // info.requested_formats.pop();
        return info;
    } catch (err) {
        console.error(err);
    }
}

async function fetchLyrics() {
    // const songData = await yt.ytmGetSong('-3vUz7QPljM')
    const lyricsData = await yt.ytmGetLyrics(videoId)
    // const jsonData = JSON.stringify(lyricsData, null, 2);
    return lyricsData;
}

async function fetchNextSong() {
    // const songData = await yt.ytmGetSong('-3vUz7QPljM')
    // const nextSongData = await yt.next({
    //     videoId: videoId,     // Video ID for related content
    //     //   continuation?: string   // Optional: continuation token for pagination
    // })
    // // const jsonData = JSON.stringify(nextSongData, null, 2);
    // const temp = nextSongData.contents.singleColumnWatchNextResults.results.results.contents[2].itemSectionRenderer.contents
    // temp.pop();
    // temp.map((item) => {
    //     // console.log(item.videoWithContextRenderer)
    //     delete item.videoWithContextRenderer.shortViewCountText;
    //     delete item.videoWithContextRenderer.menu;
    //     delete item.videoWithContextRenderer.thumbnailOverlays;
    //     delete item.videoWithContextRenderer.channelThumbnail;
    //     delete item.videoWithContextRenderer.accessibility;
    // })
    // return temp;

    const relatedData = await youtube.music.getRelated(videoId);
    await relatedData.contents[0].contents.map((item) => {
        delete item.menu;
        delete item.overlay;
        delete item.album;
        delete item.flex_columns[1];
        delete item.flex_columns[2];
    })

    return await relatedData.contents[0].contents;
}

app.get("/home/play", async (req, res) => {
    try {
        const songData = await fetchSong();
        // const lyricsData = await fetchLyrics();
        const nextSongData = await fetchNextSong();
        res.json({
            songData: songData,
            lyricsData: "lyricsData",
            nextSongData: nextSongData
        });
    } catch (error) {
        console.error("Error fetching play data:", error);
        res.status(500).send("Error fetching play data");
    }
});

app.get("/home/playphone", async (req, res) => {
    try {
        // console.time("song")
        const songData = await fetchSong1();
        // const lyricsData = await fetchLyrics();
        const nextSongData = await fetchNextSong();
        // console.timeEnd("song");

        res.json({
            songData: songData,
            lyricsData: "lyricsData",
            nextSongData: nextSongData
        });

        // const nextSongData = await fetchNextSong();
        // res.json({
        //     nextSongData: nextSongData
        // });

    } catch (error) {
        console.error("Error fetching play data:", error);
        res.status(500).send("Error fetching play data");
    }
});

app.listen(3000, () => {
    console.log("server run at http://localhost:3000/home");
})