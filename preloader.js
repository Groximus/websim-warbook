// Define all assets that need to be preloaded
const imageAssets = [
  'warbook-logo.jpg',
  'orcwarrior-attack2.webp',
  'crossbowman.webp',
  'crossbowman-attack.webp',
  'ogre.webp',
  'orcwarrior-attack.webp',
  'swordman-shield.webp',
  'elfarcher.webp',
  'elfarcher-attack.webp',
  'orcwarrior.webp',
  'bladedancer.webp',
  'orcshaman-attack.webp',
  'swordman.webp',
  'Lancer-attack.webp',
  'swampmonster.webp',
  'demonwarrior.webp',
  'swordman-attack.webp',
  'Lancer.webp',
  'swampmonster-attack.webp',
  'beastslayer.webp',
  'beastslayer-attack.webp',
  'bladedancer-attack.webp',
  'orcshaman.webp',
  'warbook splahs.jpg',
  'ogre-attack.webp',
  'demonwarrior-attack.webp',
  'warbook-logo.png',
  'siegeballista.webp',
  'siegeballista-attack.webp'
];

// audio preloaded all future sounds must be added here to be preloaded
const audioAssets = [
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/archer-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/shaman-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ogre-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ogre-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ogre-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/demon-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/demon-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/demon-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ballista-atk.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ballista-hurt.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ballista-dead.mp3',
  'https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/battlesong3.mp3'
];

// Create and append the loading popup
function createLoadingPopup() {
  const popup = document.createElement('div');
  popup.className = 'loading-popup';
  popup.innerHTML = `
    <div class="loading-content">
      <h3>Loading Assets</h3>
      <div class="progress-container">
        <div class="progress-bar" id="loading-progress"></div>
      </div>
      <div class="loading-details">
        <span id="loading-item">Initializing...</span>
      </div>
      <div class="loading-stats">
        <span id="loading-count">0</span>/<span id="loading-total"></span>
      </div>
      <div id="loading-error" style="display: none; color: red; margin-top: 10px; font-weight: bold;">
        Loading stuck. Refresh page
      </div>
    </div>
  `;
  document.body.appendChild(popup);
  
  // Add a timeout to show error message if loading takes too long
  const errorTimeout = setTimeout(() => {
    const errorMessage = document.getElementById('loading-error');
    if (errorMessage) {
      errorMessage.style.display = 'block';
    }
  }, 5000);
  
  return { popup, errorTimeout };
}

function updateLoadingProgress(item, loaded, total) {
  const progressBar = document.getElementById('loading-progress');
  const loadingItem = document.getElementById('loading-item');
  const loadingCount = document.getElementById('loading-count');
  const loadingTotal = document.getElementById('loading-total');
  
  const percentage = Math.floor((loaded / total) * 100);
  
  progressBar.style.width = `${percentage}%`;
  loadingItem.textContent = `Loading: ${item}`;
  loadingCount.textContent = loaded;
  loadingTotal.textContent = total;
}

// Preload a single image and return a promise
function preloadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => {
      console.warn(`Failed to load image: ${url}`);
      resolve(url); // Resolve anyway to continue loading
    };
    img.src = url;
  });
}

// Preload a single audio file and return a promise
function preloadAudio(url) {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    audio.oncanplaythrough = () => resolve(url);
    audio.onerror = () => {
      console.warn(`Failed to load audio: ${url}`);
      resolve(url); // Resolve anyway to continue loading
    };
    audio.src = url;
    audio.volume = 0.01; // Set to 1% volume
    audio.load();
    
    // Play the audio once at low volume for better preloading
    audio.play().then(() => {
      // Pause after a short moment
      setTimeout(() => {
        audio.pause();
        audio.currentTime = 0;
      }, 100);
    }).catch(e => {
      console.warn(`Could not autoplay audio for preloading: ${url}`, e);
    });
  });
}

// Main preload function
export function preloadAssets() {
  const { popup, errorTimeout } = createLoadingPopup();
  const totalAssets = imageAssets.length + audioAssets.length;
  let loadedAssets = 0;
  
  updateLoadingProgress('Starting...', 0, totalAssets);
  
  // Preload all images first
  const imagePromises = imageAssets.map(url => 
    preloadImage(url).then(loadedUrl => {
      loadedAssets++;
      updateLoadingProgress(loadedUrl, loadedAssets, totalAssets);
    })
  );
  
  // Then preload all audio files
  const audioPromises = audioAssets.map(url => 
    preloadAudio(url).then(loadedUrl => {
      loadedAssets++;
      updateLoadingProgress(loadedUrl, loadedAssets, totalAssets);
    })
  );
  
  // Return a promise that resolves when all assets are loaded
  return Promise.all([...imagePromises, ...audioPromises])
    .then(() => {
      // Clear the error timeout since loading completed successfully
      clearTimeout(errorTimeout);
      
      // Remove the loading popup when everything is loaded
      setTimeout(() => {
        popup.classList.add('fade-out');
        setTimeout(() => popup.remove(), 1000);
      }, 500);
      return true;
    });
}