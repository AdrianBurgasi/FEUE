(() => {
  const music = document.getElementById('background-music');
  const toggle = document.getElementById('music-toggle');
  const status = document.getElementById('music-status');
  const audioTracks = [
    'assets/audio/copacabana.mp3',
    'assets/audio/calabria.mp3',
    'assets/audio/littlethings.mp3',
    'assets/audio/Stromae - Alors on Danse (Lyrics) [TikTok Song].mp3',
    'assets/audio/Six Different Ways - The Cure.mp3',
    'assets/audio/Peggy Gou - (It Goes Like) Nanana.mp3',
    'assets/audio/confidence.mp3',
  ];
  const trackDuration = 50;
  const fadeDuration = 1.5;
  let currentTrack;
  let currentTrackReady = Promise.resolve(false);
  let manuallyPaused = false;
  let pendingPlay = false;
  let unavailable = false;
  let playedSeconds = 0;
  let transitionPhase = null;
  let transitionProgress = 0;
  let lastTick = performance.now();

  function chooseRandomTrack() {
    const availableTracks = audioTracks.filter(track => track !== currentTrack);
    return availableTracks[Math.floor(Math.random() * availableTracks.length)];
  }

  function setTrack(track) {
    currentTrack = track;
    currentTrackReady = new Promise(resolve => {
      function cleanup() {
        music.removeEventListener('loadedmetadata', onMetadata);
        music.removeEventListener('error', onError);
      }

      function onMetadata() {
        cleanup();
        const duration = Number.isFinite(music.duration) ? music.duration : 50;
        const latestStart = Math.min(50, Math.max(0, duration - 1));
        const earliestStart = Math.min(1, latestStart);
        music.currentTime = earliestStart + Math.random() * (latestStart - earliestStart);
        resolve(true);
      }

      function onError() {
        cleanup();
        resolve(false);
      }

      music.addEventListener('loadedmetadata', onMetadata);
      music.addEventListener('error', onError);
      music.src = track;
      music.load();
      if (music.readyState >= 1) onMetadata();
    });
  }

  function updateToggle() {
    const playing = !music.paused && !music.ended;
    toggle.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', playing ? 'Pausar música ambiental' : 'Activar música ambiental');
    toggle.title = playing ? 'Pausar música ambiental' : 'Activar música ambiental';
  }

  function showMissingAudio() {
    if (unavailable) return;
    unavailable = true;
    const audioPath = currentTrack || 'assets/audio';
    toggle.disabled = true;
    toggle.setAttribute('aria-label', `Agrega una canción en ${audioPath}`);
    toggle.title = `Agrega una canción en ${audioPath}`;
    status.textContent = `No se encontró la pista. Agrega tu archivo en ${audioPath}.`;
  }

  async function playMusic() {
    if (unavailable) return;
    pendingPlay = true;
    try {
      const trackReady = await currentTrackReady;
      if (!trackReady || unavailable || manuallyPaused) return;
      await music.play();
      status.textContent = 'Música ambiental activada.';
      updateToggle();
    } catch (error) {
      updateToggle();
      if (error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        status.textContent = 'Pulsa Música o interactúa con la página para activar el audio.';
        return;
      }
      if (error.name === 'NotSupportedError') {
        showMissingAudio();
        return;
      }
      console.error('No se pudo reproducir la música ambiental.', error);
      status.textContent = 'No se pudo reproducir la música ambiental.';
    } finally {
      pendingPlay = false;
      updateToggle();
    }
  }

  function advanceTransition(deltaSeconds) {
    transitionProgress += deltaSeconds;
    const progress = Math.min(transitionProgress / fadeDuration, 1);

    if (transitionPhase === 'fade-out') {
      music.volume = 1 - progress;
      if (progress === 1) {
        music.pause();
        setTrack(chooseRandomTrack());
        music.volume = 0;
        transitionPhase = 'fade-in';
        transitionProgress = 0;
        void playMusic();
      }
      return;
    }

    music.volume = progress;
    if (progress === 1) {
      music.volume = 1;
      transitionPhase = null;
      transitionProgress = 0;
      playedSeconds = fadeDuration;
    }
  }

  function updatePlayback() {
    const now = performance.now();
    const deltaSeconds = (now - lastTick) / 1000;
    lastTick = now;
    if (music.paused || unavailable) return;

    if (transitionPhase) {
      advanceTransition(deltaSeconds);
      return;
    }

    playedSeconds += deltaSeconds;
    if (playedSeconds >= trackDuration) {
      transitionPhase = 'fade-out';
      transitionProgress = 0;
    }
  }

  function resumeAfterGesture(event) {
    if (event.target instanceof Element && event.target.closest('#music-toggle')) return;
    document.removeEventListener('pointerdown', resumeAfterGesture);
    document.removeEventListener('keydown', resumeAfterGesture);
    if (!manuallyPaused && music.paused && !unavailable) void playMusic();
  }

  setTrack(chooseRandomTrack());
  music.volume = 1;
  music.addEventListener('error', showMissingAudio);
  music.addEventListener('play', updateToggle);
  music.addEventListener('pause', updateToggle);
  toggle.addEventListener('click', () => {
    if (music.paused && !pendingPlay) {
      manuallyPaused = false;
      void playMusic();
    } else {
      manuallyPaused = true;
      pendingPlay = false;
      music.pause();
      status.textContent = 'Música ambiental pausada.';
      updateToggle();
    }
  });

  window.setInterval(updatePlayback, 100);
  document.addEventListener('pointerdown', resumeAfterGesture);
  document.addEventListener('keydown', resumeAfterGesture);
  updateToggle();
  void playMusic();
})();
