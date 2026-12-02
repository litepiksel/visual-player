import { parseBlob } from "music-metadata";
import { getColorSync } from "colorthief";

let playbutton = document.querySelector("#play");
let playicon = document.querySelector("#play i");
let inputbutton = document.querySelector("#song-input input");
let audio = document.querySelector("#audio-player");
let length = document.querySelector("#audio-player").duration;
let rightseek = document.querySelector("#right");
let leftseek = document.querySelector("#left");
let currentupdate = document.querySelector("#audio-player").currentTime;
let songtitle = document.querySelector("#song-title");
let songartist = document.querySelector("#song-artist");
let songalbum = document.querySelector("#song-album");
let albumcover = document.querySelector("#album-cover img");
let seekbar = document.querySelector("#seek-bar");
let currenttime = document.querySelector("#current-time");
let duration = document.querySelector("#duration");
let volumeslider = document.querySelector("#volume-slider");
let repeatbutton = document.querySelector("#repeat");
let player = document.querySelector("#music-player");
let infotoggle = document.querySelector("#info-toggle");
let playerwrapper = document.querySelector("#player-wrapper");
let infotitle = document.querySelector("#info-title");
let infoartist = document.querySelector("#info-artist");
let infoalbum = document.querySelector("#info-album");
let infoFilename = document.querySelector("#info-filename");
let infoFileType = document.querySelector("#info-filetype");
let infoLength = document.querySelector("#info-length");
let infoSize = document.querySelector("#info-size");
let infoBitrate = document.querySelector("#info-bitrate");
let infoSampleRate = document.querySelector("#info-samplerate");
let infoBitDepth = document.querySelector("#info-bitdepth");
let infoGenre = document.querySelector("#info-genre");
let infoRelease = document.querySelector("#info-release");
let infoComments = document.querySelector("#info-comments");
let playlisttoggle = document.querySelector("#playlist-toggle");


let benergyMultiplier = 1;

let songurl;
let artworkurl;

let audioContext = new AudioContext();
let source = audioContext.createMediaElementSource(audio);
let analyser = audioContext.createAnalyser();
let volumeGain = audioContext.createGain();

source.connect(analyser);
analyser.connect(volumeGain);
volumeGain.connect(audioContext.destination);

audio.volume = 1;

let frequencyData = new Uint8Array(analyser.frequencyBinCount);

let smoothbass = 0;
let smoothmids = 0;
let smoothhighs = 0;
let previousbass = 0;
let benergy = 0;
let lastkick = 0;

function showFrequencyData() {
    analyser.getByteFrequencyData(frequencyData);
    let bass = getAverage(frequencyData, 1, 11);
    let basschange = bass - previousbass;

    if (basschange > 8 && performance.now() - lastkick > 140) {
        benergy = 3;
        lastkick = performance.now();
    }
    previousbass = bass;
    benergy *= 0.985;

    let mids = getAverage(frequencyData, 11, 171);
    let highs = getAverage(frequencyData, 171, 854);

    let basssmoothing = bass > smoothbass ? 0.3 : 0.08;
    smoothbass += (bass - smoothbass) * basssmoothing;
    
    smoothmids += (mids - smoothmids) * 0.1;
    smoothhighs += (highs - smoothhighs) * 0.1;

    // console.log("Bass:", bass, "Mids:", mids, "Highs:", highs); 
    // console.log(smoothbass, smoothmids, smoothhighs);

    let normalbass = Math.min(smoothbass / 255, 1) * 0.9;
    let impact = Math.min((benergy / 3) * benergyMultiplier, 1) * 0.2;

    let overlayopacity = 0.9 - (normalbass * 0.85) - (impact * 1.5);
    overlayopacity = Math.max(0.05, overlayopacity);

    document.querySelector("#music-player").style.setProperty("--overlay-opacity", overlayopacity);

    requestAnimationFrame(showFrequencyData);
}


showFrequencyData();

function getAverage(data, start, end) {
    let total = 0;

    for (let i = start; i < end; i++) {
        total += data[i];
    }

    return total / (end - start);
}

function applyFallbackAccent() {
    playerwrapper.style.setProperty("--accent-color", "rgb(145, 145, 145)");
}

function updateAccentColor() {
    if (!albumcover.complete || albumcover.naturalWidth === 0) {
        console.log("Artwork is not loaded");
        applyFallbackAccent();
        return;
    }

    try {
        let color = getColorSync(albumcover);

        if (!color) {
            throw new Error("No color was extracted");
        }

        let accent = color.css();

        playerwrapper.style.setProperty("--accent-color", accent);

        console.log("Extracted accent color:", accent);
    }
    catch (error) {
        console.error("Color extraction failed:", error);
        applyFallbackAccent();
    }
}

async function loadSong(song) {
    if (!song || !song.type.startsWith("audio/")) {
        alert("Please select a valid audio file.");
        return;
    }

    if (songurl) {
        URL.revokeObjectURL(songurl);
    }

    songurl = URL.createObjectURL(song);
    audio.src = songurl;

    currentupdate = 0;
    playicon.className = "fa-solid fa-play";

    try {
        let meta = await parseBlob(song);
        let format = meta.format;
        infoFileType.textContent = format.container
            ? format.container.toUpperCase()
            : song.name.split(".").pop().toUpperCase();
        let common = meta.common;

        infoFilename.textContent = song.name;
        infoLength.textContent = format.duration
            ? formatTime(format.duration)
            : "Not available";

        infoSize.textContent = formatFileSize(song.size);

        infoBitrate.textContent = formatBitrate(format.bitrate);

        infoSampleRate.textContent = format.sampleRate
            ? format.sampleRate + " Hz"
            : "Not available";

        infoBitDepth.textContent = format.bitsPerSample
            ? format.bitsPerSample + " bit"
            : "Not available";

        infoGenre.textContent = common.genre?.join(", ") || "Not available";

        infoRelease.textContent =
            common.date || common.year || "Not available";

        infoComments.textContent =
            common.comment?.join(", ") || "Not available";
        if (meta.common.picture && meta.common.picture.length > 0) {
            let picture = meta.common.picture[0];

            if (artworkurl) {
                URL.revokeObjectURL(artworkurl);
            }

            let artworkblob = new Blob([picture.data], {
                type: picture.format
            });

            artworkurl = URL.createObjectURL(artworkblob);

            // Wait for the artwork to finish loading
            albumcover.onload = updateAccentColor;

            albumcover.src = artworkurl;

            player.style.setProperty(
                "--player-artwork",
                `url("${artworkurl}")`
            );
        }

        else {
            albumcover.onload = null;
            albumcover.src = "/media/album.jpg";

            player.style.setProperty(
                "--player-artwork",
                'url("/media/album.jpg")'
            );

            applyFallbackAccent();
        }

        songtitle.textContent = meta.common.title || song.name;
        songartist.textContent = meta.common.artist || "Unknown Artist";
        songalbum.textContent = meta.common.album || "Unknown Album";
        infotitle.textContent = songtitle.textContent;
        infoartist.textContent = songartist.textContent;
        infoalbum.textContent = songalbum.textContent;
        console.log(meta.common);
    }
    catch (error) {
        console.log("Metadata extraction failed:", error);

        songtitle.textContent = song.name;
        songartist.textContent = "Unknown Artist";
        songalbum.textContent = "Unknown Album";

        infotitle.textContent = songtitle.textContent;
        infoartist.textContent = songartist.textContent;
        infoalbum.textContent = songalbum.textContent;
    }

    

    console.log(song);
    console.log(songurl);
}

function formatFileSize(bytes) {
    if (!Number.isFinite(bytes)) return "Not available";

    if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(2) + " KB";
    }

    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function formatBitrate(bitrate) {
    if (!Number.isFinite(bitrate)) return "Not available";
    return Math.round(bitrate / 1000) + " kbps";
}


inputbutton.addEventListener("change", function() {
    let song = inputbutton.files[0];
    loadSong(song);
});

let droparea = document.querySelector("#music-player");

droparea.addEventListener("dragover", function(event) {
    event.preventDefault();
    droparea.classList.add("drag-over");
});

droparea.addEventListener("dragleave", function() {
    droparea.classList.remove("drag-over");
});

droparea.addEventListener("drop", function(event) {
    event.preventDefault();
    droparea.classList.remove("drag-over");

    let song = event.dataTransfer.files[0];
    loadSong(song);
});

playbutton.addEventListener("click", function(){
    if (playicon.className === ("fa-solid fa-pause")) {
        playicon.className = ("fa-solid fa-play");
        document.querySelector("#audio-player").pause();
    }
    else {
        playicon.className = ("fa-solid fa-pause");
        console.log(audio.src);
        console.log(audio.readyState);
        audioContext.resume();
        audio.play();
        document.querySelector("#audio-player").play();
    };
});

function formatTime(time) {
    let minutes = Math.floor(time / 60);
    let seconds = Math.floor(time % 60);

    if (seconds < 10) {
        seconds = "0" + seconds;
    }

    return minutes + ":" + seconds;
}

setInterval(function() {
    if (playicon.className === ("fa-solid fa-pause")) {
        currentupdate = document.querySelector("#audio-player").currentTime;
        console.log(currentupdate);
    }
},100);

audio.addEventListener("timeupdate", function() {
    seekbar.max = audio.duration;
    seekbar.value = audio.currentTime;

    currenttime.textContent = formatTime(audio.currentTime);
});
function updateDuration() {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
        seekbar.max = audio.duration;
        duration.textContent = formatTime(audio.duration);
    }
}

audio.addEventListener("loadedmetadata", updateDuration);
audio.addEventListener("durationchange", updateDuration);

seekbar.addEventListener("input", function() {
    audio.currentTime = seekbar.value;
});

rightseek.addEventListener("click", function() {
    let current = document.querySelector("#audio-player").currentTime;
    document.querySelector("#audio-player").currentTime = (current + 30)
});

leftseek.addEventListener("click", function() {
    let current = document.querySelector("#audio-player").currentTime;
    if (current - 30 < 0) {
        audio.currentTime = 0;
    } else {
        document.querySelector("#audio-player").currentTime = (current - 30)
    };
});

volumeslider.addEventListener("input", function() {
    volumeGain.gain.value = Number(volumeslider.value);
});

audio.addEventListener("ended", function() {
    playicon.className = ("fa-solid fa-play");
    document.querySelector("#audio-player").pause();
    audio.currentTime = 0;
    console.log(audio.src);
});

repeatbutton.addEventListener("click", function() {
    audio.loop = !audio.loop;

    repeatbutton.classList.toggle("active", audio.loop);

    repeatbutton.title = audio.loop
        ? "Repeat One: On"
        : "Repeat: Off";

    console.log("Repeat:", audio.loop);
});



async function loadDefaultSong() {
    try {
        let response = await fetch("/media/Falling%20Slow.flac");

        if (!response.ok) {
            throw new Error("Could not find Falling Slow.flac");
        }

        let blob = await response.blob();

        let song = new File(
            [blob],
            "Falling Slow.flac",
            { type: "audio/flac" }
        );

        await loadSong(song);

        console.log("Default song loaded successfully");
    }
    catch (error) {
        console.error("Default song loading failed:", error);
    }
}

loadDefaultSong();

infotoggle.addEventListener("click", function() {
    playerwrapper.classList.toggle("info-open");
});

playlisttoggle.addEventListener("click", function() {
    playerwrapper.classList.toggle("playlist-open");
});