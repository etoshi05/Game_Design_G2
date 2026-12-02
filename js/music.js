
/* =========================================
   夜路・番婆｜單鍵背景音樂播放器
========================================= */

document.addEventListener("DOMContentLoaded", () => {

  const playlist = [
    "assets/audio/where_the_floorboards_settle.mp3",
    "assets/audio/Whispers of Fanpo .mp3"
    ];

  let currentTrack = 0;

  const audio = new Audio();
  audio.volume = 0.25;
  audio.preload = "auto";

  // 建立左下角音樂按鈕
  const player = document.createElement("button");

  player.className = "music-float";
  player.type = "button";
  player.id = "musicToggle";

  player.innerHTML = `
    <span class="music-icon music-muted" aria-hidden="true">
        <svg viewBox="0 0 24 24">
        <path d="M11 5 6 9H2v6h4l5 4V5Z"/>
        <path d="m22 9-6 6"/>
        <path d="m16 9 6 6"/>
        </svg>
    </span>

    <span class="music-icon music-playing" aria-hidden="true">♫</span>
    `;

  player.setAttribute("aria-label", "播放背景音樂");
  player.setAttribute("aria-pressed", "false");

  document.body.appendChild(player);

  // 載入歌曲
  function loadTrack(index) {
    currentTrack = index % playlist.length;
    audio.src = playlist[currentTrack];
  }

  // 更新按鈕狀態
  function updatePlayer(isPlaying) {
    player.classList.toggle("is-playing", isPlaying);

    player.setAttribute(
      "aria-label",
      isPlaying ? "暫停背景音樂" : "播放背景音樂"
    );

    player.setAttribute(
      "aria-pressed",
      String(isPlaying)
    );
  }

  // 播放音樂
  async function playMusic() {
    try {
      await audio.play();
      updatePlayer(true);
    } catch (error) {
      updatePlayer(false);
      console.log("背景音樂播放失敗：", error);
    }
  }

  // 點擊播放／暫停
  player.addEventListener("click", () => {
    if (audio.paused) {
      playMusic();
    } else {
      audio.pause();
      updatePlayer(false);
    }
  });

  // 第一首結束後播放第二首
  audio.addEventListener("ended", () => {
    loadTrack(currentTrack + 1);
    playMusic();
  });

  // 音樂播放狀態同步
  audio.addEventListener("pause", () => {
    updatePlayer(false);
  });

  audio.addEventListener("play", () => {
    updatePlayer(true);
  });

  // 初始化
    // 初始化並嘗試自動播放
    loadTrack(0);
    playMusic();

});
