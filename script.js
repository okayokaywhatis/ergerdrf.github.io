class ElijahProxyScramjet {
    constructor() {
        this.currentPage = 'home';
        this.scramjetController = null;
        this.bareMuxConnection = null;
        this.currentFrame = null;
        this.settings = {
            transport: 'libcurl',
            wispServer: 'wss://wisp.mercurywork.shop/',
            autoRegisterSW: true,
            theme: 'dark',
            particles: true,
            cloakSite: 'none'
        };
        this.init();
    }

    async init() {
        this.loadSettings();
        this.setupEventListeners();
        this.createParticles();
        this.updateUI();
        
        // Initialize Scramjet
        try {
            await this.initializeScramjet();
        } catch (error) {
            console.error('Failed to initialize Scramjet:', error);
            this.showError('Scramjet initialization failed', error.toString());
        }
    }

    loadSettings() {
        const saved = localStorage.getItem('elijahProxySettings');
        if (saved) {
            this.settings = { ...this.settings, ...JSON.parse(saved) };
        }
    }

    saveSettings() {
        localStorage.setItem('elijahProxySettings', JSON.stringify(this.settings));
    }

    async initializeScramjet() {
        // Check if Scramjet is loaded
        if (typeof $scramjetLoadController === 'undefined') {
            throw new Error('Scramjet library not loaded');
        }

        // Initialize Scramjet controller
        const { ScramjetController } = $scramjetLoadController();
        this.scramjetController = new ScramjetController({
            files: {
                wasm: 'https://cdn.jsdelivr.net/npm/@mercuryworkshop/scramjet@latest/dist/scramjet.wasm.wasm',
                all: 'https://cdn.jsdelivr.net/npm/@mercuryworkshop/scramjet@latest/dist/scramjet.all.js',
                sync: 'https://cdn.jsdelivr.net/npm/@mercuryworkshop/scramjet@latest/dist/scramjet.sync.js',
            },
        });

        await this.scramjetController.init();

        // Initialize BareMux connection
        if (typeof BareMux !== 'undefined') {
            this.bareMuxConnection = new BareMux.BareMuxConnection('/baremux/worker.js');
        }
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = e.target.dataset.page;
                this.switchPage(page);
            });
        });

        // Search form
        document.getElementById('searchForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const query = document.getElementById('searchInput').value.trim();
            if (query) {
                this.handleSearch(query);
            }
        });

        // Quick sites
        document.querySelectorAll('.site-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const url = e.currentTarget.dataset.url;
                this.navigateToUrl(url);
            });
        });

        // Browser controls
        document.getElementById('browserGo').addEventListener('click', () => {
            const url = document.getElementById('browserUrl').value.trim();
            if (url) {
                this.navigateToUrl(url);
            }
        });

        document.getElementById('browserUrl').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const url = e.target.value.trim();
                if (url) {
                    this.navigateToUrl(url);
                }
            }
        });

        document.getElementById('browserBack').addEventListener('click', () => {
            this.browserGoBack();
        });

        document.getElementById('browserForward').addEventListener('click', () => {
            this.browserGoForward();
        });

        document.getElementById('browserReload').addEventListener('click', () => {
            this.browserReload();
        });

        document.getElementById('browserHome').addEventListener('click', () => {
            this.showBrowserHome();
        });

        // Transport method selector
        document.getElementById('transportMethod').addEventListener('change', (e) => {
            this.settings.transport = e.target.value;
            this.saveSettings();
        });

        // Games
        document.querySelectorAll('.play-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const gameCard = e.target.closest('.game-card');
                const url = gameCard.dataset.url;
                this.navigateToUrl(url);
            });
        });

        // Apps
        document.querySelectorAll('.app-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const url = e.currentTarget.dataset.url;
                this.navigateToUrl(url);
            });
        });

        // Settings
        document.getElementById('globalTransport').addEventListener('change', (e) => {
            this.settings.transport = e.target.value;
            this.saveSettings();
            document.getElementById('transportMethod').value = e.target.value;
        });

        document.getElementById('wispServer').addEventListener('change', (e) => {
            this.settings.wispServer = e.target.value;
            this.saveSettings();
        });

        document.getElementById('autoRegisterSW').addEventListener('change', (e) => {
            this.settings.autoRegisterSW = e.target.checked;
            this.saveSettings();
        });

        document.getElementById('theme').addEventListener('change', (e) => {
            this.settings.theme = e.target.value;
            this.saveSettings();
            this.applyTheme(e.target.value);
        });

        document.getElementById('particles').addEventListener('change', (e) => {
            this.settings.particles = e.target.checked;
            this.saveSettings();
            this.toggleParticles(e.target.checked);
        });

        document.getElementById('cloakSite').addEventListener('change', (e) => {
            this.settings.cloakSite = e.target.value;
            this.saveSettings();
            this.applyTabCloak(e.target.value);
        });

        document.getElementById('clearData').addEventListener('click', () => {
            if (confirm('Clear all data and settings?')) {
                localStorage.clear();
                location.reload();
            }
        });

        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => {
            const currentTheme = this.settings.theme === 'dark' ? 'light' : 'dark';
            this.settings.theme = currentTheme;
            this.saveSettings();
            this.applyTheme(currentTheme);
            document.getElementById('theme').value = currentTheme;
        });

        // Tab cloak
        document.getElementById('tabCloak').addEventListener('click', () => {
            this.cycleTabCloak();
        });

        // Load settings into UI
        this.loadSettingsIntoUI();
    }

    loadSettingsIntoUI() {
        document.getElementById('transportMethod').value = this.settings.transport;
        document.getElementById('globalTransport').value = this.settings.transport;
        document.getElementById('wispServer').value = this.settings.wispServer;
        document.getElementById('autoRegisterSW').checked = this.settings.autoRegisterSW;
        document.getElementById('theme').value = this.settings.theme;
        document.getElementById('particles').checked = this.settings.particles;
        document.getElementById('cloakSite').value = this.settings.cloakSite;
        
        this.applyTheme(this.settings.theme);
        this.toggleParticles(this.settings.particles);
    }

    switchPage(page) {
        // Update navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        document.querySelector(`[data-page="${page}"]`).classList.add('active');

        // Update pages
        document.querySelectorAll('.page').forEach(p => {
            p.classList.remove('active');
        });
        document.getElementById(`${page}Page`).classList.add('active');

        this.currentPage = page;
    }

    async handleSearch(query) {
        // Check if it's a URL or search query
        if (this.isValidUrl(query)) {
            await this.navigateToUrl(query);
        } else {
            // It's a search query
            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
            await this.navigateToUrl(searchUrl);
        }
    }

    isValidUrl(string) {
        try {
            new URL(string);
            return true;
        } catch (_) {
            return false;
        }
    }

    async navigateToUrl(url) {
        // Handle special URLs
        if (url.startsWith('elijah://')) {
            this.handleSpecialUrl(url);
            return;
        }

        // Add protocol if missing
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }

        // Switch to browser page
        this.switchPage('browser');

        // Update URL bar
        document.getElementById('browserUrl').value = url;

        // Hide browser home and show loading
        document.getElementById('browserHome').style.display = 'none';
        this.showLoading(true);

        try {
            await this.loadUrlWithScramjet(url);
        } catch (error) {
            console.error('Failed to load URL:', error);
            this.showError('Failed to load URL', error.toString());
            this.showLoading(false);
            this.showBrowserHome();
        }
    }

    async loadUrlWithScramjet(url) {
        if (!this.scramjetController) {
            throw new Error('Scramjet not initialized');
        }

        // Register service worker if needed
        if (this.settings.autoRegisterSW) {
            await this.registerServiceWorker();
        }

        // Set up transport
        await this.setupTransport();

        // Create frame
        if (this.currentFrame) {
            this.currentFrame.destroy();
        }

        this.currentFrame = this.scramjetController.createFrame();
        const frameContainer = document.getElementById('scramjetFrame');
        frameContainer.innerHTML = '';
        frameContainer.appendChild(this.currentFrame.frame);

        // Navigate to URL
        this.currentFrame.go(url);
        this.showLoading(false);
    }

    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                await navigator.serviceWorker.register('/sw.js');
            } catch (error) {
                console.warn('Service worker registration failed:', error);
            }
        }
    }

    async setupTransport() {
        if (!this.bareMuxConnection) return;

        const wispUrl = this.settings.wispServer;
        
        // Set transport based on settings
        switch (this.settings.transport) {
            case 'libcurl':
                await this.bareMuxConnection.setTransport('/libcurl/index.mjs', [
                    { websocket: wispUrl }
                ]);
                break;
            case 'epoxy':
                await this.bareMuxConnection.setTransport('/epoxy/index.mjs', [
                    { websocket: wispUrl }
                ]);
                break;
            case 'bare':
                await this.bareMuxConnection.setTransport('/baremod/index.js', [
                    { websocket: wispUrl }
                ]);
                break;
        }
    }

    handleSpecialUrl(url) {
        switch (url) {
            case 'elijah://home':
                this.showBrowserHome();
                break;
            default:
                this.showError('Unknown special URL', url);
        }
    }

    showBrowserHome() {
        document.getElementById('browserHome').style.display = 'flex';
        document.getElementById('scramjetFrame').innerHTML = '';
        document.getElementById('browserUrl').value = 'elijah://home';
        
        if (this.currentFrame) {
            this.currentFrame.destroy();
            this.currentFrame = null;
        }
    }

    browserGoBack() {
        if (this.currentFrame) {
            this.currentFrame.back();
        }
    }

    browserGoForward() {
        if (this.currentFrame) {
            this.currentFrame.forward();
        }
    }

    browserReload() {
        if (this.currentFrame) {
            this.currentFrame.reload();
        }
    }

    applyTheme(theme) {
        if (theme === 'light') {
            document.documentElement.style.setProperty('--bg-primary', '#f5f5f5');
            document.documentElement.style.setProperty('--bg-secondary', '#ffffff');
            document.documentElement.style.setProperty('--bg-tertiary', '#e0e0e0');
            document.documentElement.style.setProperty('--text-primary', '#333333');
            document.documentElement.style.setProperty('--text-secondary', '#666666');
            document.documentElement.style.setProperty('--text-tertiary', '#999999');
            document.documentElement.style.setProperty('--border-color', '#dddddd');
            document.getElementById('themeToggle').innerHTML = '<i class="fas fa-sun"></i>';
        } else {
            document.documentElement.style.setProperty('--bg-primary', '#0f0f23');
            document.documentElement.style.setProperty('--bg-secondary', '#1a1a2e');
            document.documentElement.style.setProperty('--bg-tertiary', '#16213e');
            document.documentElement.style.setProperty('--text-primary', '#ffffff');
            document.documentElement.style.setProperty('--text-secondary', '#a8a8b3');
            document.documentElement.style.setProperty('--text-tertiary', '#6c6c7c');
            document.documentElement.style.setProperty('--border-color', '#2a2a3e');
            document.getElementById('themeToggle').innerHTML = '<i class="fas fa-moon"></i>';
        }
    }

    toggleParticles(enabled) {
        const bgAnimation = document.querySelector('.bg-animation');
        if (enabled) {
            this.createParticles();
        } else {
            const particles = bgAnimation.querySelector('.particles');
            if (particles) {
                particles.remove();
            }
        }
    }

    createParticles() {
        const bgAnimation = document.querySelector('.bg-animation');
        if (!bgAnimation || !this.settings.particles) return;

        // Remove existing particles
        const existingParticles = bgAnimation.querySelector('.particles');
        if (existingParticles) {
            existingParticles.remove();
        }

        const particlesContainer = document.createElement('div');
        particlesContainer.className = 'particles';
        
        for (let i = 0; i < 50; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.cssText = `
                position: absolute;
                width: 2px;
                height: 2px;
                background: var(--primary-color);
                border-radius: 50%;
                opacity: 0.7;
                left: ${Math.random() * 100}%;
                animation: float ${15 + Math.random() * 10}s linear infinite;
                animation-delay: ${Math.random() * 20}s;
            `;
            particlesContainer.appendChild(particle);
        }
        
        // Add float animation
        if (!document.querySelector('#particleAnimation')) {
            const style = document.createElement('style');
            style.id = 'particleAnimation';
            style.textContent = `
                @keyframes float {
                    0% { transform: translateY(100vh) translateX(0); opacity: 0; }
                    10% { opacity: 0.7; }
                    90% { opacity: 0.7; }
                    100% { transform: translateY(-100vh) translateX(100px); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
        
        bgAnimation.appendChild(particlesContainer);
    }

    applyTabCloak(site) {
        const sites = {
            classroom: { 
                title: 'Google Classroom', 
                icon: 'https://ssl.gstatic.com/classroom/favicon.png' 
            },
            drive: { 
                title: 'Google Drive', 
                icon: 'https://ssl.gstatic.com/images/icons/material/system/1x/drive_2020q4_24dp.png' 
            },
            docs: { 
                title: 'Google Docs', 
                icon: 'https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico' 
            }
        };
        
        if (site === 'none') {
            document.title = 'ELIJAH PROXY - Scramjet Powered';
            let favicon = document.querySelector('link[rel="icon"]');
            if (favicon) {
                favicon.href = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🚀</text></svg>';
            }
        } else {
            const siteData = sites[site];
            if (siteData) {
                document.title = siteData.title;
                
                let favicon = document.querySelector('link[rel="icon"]');
                if (!favicon) {
                    favicon = document.createElement('link');
                    favicon.rel = 'icon';
                    document.head.appendChild(favicon);
                }
                favicon.href = siteData.icon;
            }
        }
    }

    cycleTabCloak() {
        const cloakOptions = ['none', 'classroom', 'drive', 'docs'];
        const currentIndex = cloakOptions.indexOf(this.settings.cloakSite);
        const nextIndex = (currentIndex + 1) % cloakOptions.length;
        const nextCloak = cloakOptions[nextIndex];
        
        this.settings.cloakSite = nextCloak;
        this.saveSettings();
        document.getElementById('cloakSite').value = nextCloak;
        this.applyTabCloak(nextCloak);
    }

    showLoading(show) {
        const loadingIndicator = document.getElementById('loadingIndicator');
        loadingIndicator.style.display = show ? 'flex' : 'none';
    }

    showError(message, details) {
        const errorDisplay = document.getElementById('errorDisplay');
        const errorMessage = document.getElementById('errorMessage');
        const errorDetails = document.getElementById('errorDetails');
        
        errorMessage.textContent = message;
        errorDetails.textContent = details;
        errorDisplay.style.display = 'flex';
    }

    updateUI() {
        // Update any UI elements based on current settings
        this.applyTheme(this.settings.theme);
        this.applyTabCloak(this.settings.cloakSite);
    }
}

// Service Worker Registration
async function registerSW() {
    if ('serviceWorker' in navigator) {
        try {
            // Create a simple service worker for Scramjet
            const swCode = `
                self.addEventListener('fetch', (event) => {
                    event.respondWith(fetch(event.request));
                });
            `;
            
            const blob = new Blob([swCode], { type: 'application/javascript' });
            const swUrl = URL.createObjectURL(blob);
            
            await navigator.serviceWorker.register(swUrl);
            URL.revokeObjectURL(swUrl);
        } catch (error) {
            console.warn('Service worker registration failed:', error);
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.elijahProxy = new ElijahProxyScramjet();
});

// Handle window resize
window.addEventListener('resize', () => {
    // Responsive handling if needed
});

// Handle beforeunload
window.addEventListener('beforeunload', () => {
    if (window.elijahProxy) {
        window.elijahProxy.saveSettings();
    }
});
