// Extrait uniquement la tête (face avant 8x8 + overlay) d'un skin Minecraft 64x64
export function extractHeadFromSkin(skinUrl) {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 64;
            const ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = false;

            ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64);
            try {
                ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64);
            } catch {}

            resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => resolve(skinUrl);
        img.src = skinUrl;
    });
}

// Charge skinview3d depuis CDN si ce n'est pas déjà fait
let skinviewPromise = null;

function loadSkinView3D() {
    if (window.skinview3d) return Promise.resolve(window.skinview3d);
    if (skinviewPromise) return skinviewPromise;

    skinviewPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/skinview3d@3.0.1/bundles/skinview3d.bundle.js';
        script.onload = () => {
            if (window.skinview3d) resolve(window.skinview3d);
            else reject(new Error('skinview3d non chargé'));
        };
        script.onerror = () => reject(new Error('Impossible de charger skinview3d'));
        document.head.appendChild(script);
    });

    return skinviewPromise;
}

// Crée un vrai visualiseur 3D WebGL du skin complet
export async function createSkinViewer3D(container, skinUrl) {
    container.innerHTML = '';

    try {
        const skinview3d = await loadSkinView3D();

        const canvas = document.createElement('canvas');
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        container.appendChild(canvas);

        const viewer = new skinview3d.SkinViewer({
            canvas,
            width: container.clientWidth || 240,
            height: container.clientHeight || 260,
            preserveDrawingBuffer: true
        });

        viewer.loadSkin(skinUrl);
        viewer.animation = new skinview3d.WalkingAnimation();
        viewer.animation.speed = 0.5;
        viewer.autoRotate = true;
        viewer.autoRotateSpeed = 1.2;

        // Ajuste la taille si le conteneur change
        const resizeObserver = new ResizeObserver(() => {
            if (!container.clientWidth || !container.clientHeight) return;
            viewer.setSize(container.clientWidth, container.clientHeight);
        });
        resizeObserver.observe(container);

        // Pause rotation au clic-glisser, reprise au relâchement
        container.addEventListener('mousedown', () => {
            viewer.autoRotate = false;
        });
        window.addEventListener('mouseup', () => {
            viewer.autoRotate = true;
        });
    } catch (err) {
        console.error('Erreur skinview3d:', err);
        container.innerHTML = '<p style="font-size:0.78rem;color:#8b8ba7;text-align:center;padding:10px;">Impossible de charger l’aperçu 3D</p>';
    }
}
