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

            // Face avant de la tête : x=8, y=8, 8x8
            ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64);

            // Overlay tête (casque, cheveux...) : x=40, y=8, 8x8
            try {
                ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64);
            } catch (e) {
                // ignore si le skin n'a pas d'overlay
            }

            resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => resolve(skinUrl);
        img.src = skinUrl;
    });
}

// Crée un visualiseur 3D complet du skin (tête, torse, bras, jambes)
export function createSkinViewer3D(container, skinUrl) {
    container.innerHTML = '';
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 230;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = skinUrl;

    let angleY = 0.5;
    let dragging = false;
    let lastX = 0;
    let autoRotate = true;

    img.onload = () => {
        function getPart(sx, sy, sw, sh) {
            const c = document.createElement('canvas');
            c.width = sw;
            c.height = sh;
            const pctx = c.getContext('2d');
            pctx.imageSmoothingEnabled = false;
            pctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
            return c;
        }

        // Faces avant
        const headFront = getPart(8, 8, 8, 8);
        const headOverlay = getPart(40, 8, 8, 8);
        const bodyFront = getPart(20, 20, 8, 12);
        const armFront = getPart(44, 20, 4, 12);
        const legFront = getPart(4, 20, 4, 12);

        // Faces côté (pour l'effet 3D)
        const headSide = getPart(0, 8, 8, 8);
        const bodySide = getPart(28, 20, 4, 12);
        const armSide = getPart(48, 20, 4, 12);
        const legSide = getPart(8, 20, 4, 12);

        function drawBox(partFront, partSide, x, y, w, h, depth, skew) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.translate(x, y);

            // Côté
            ctx.save();
            ctx.transform(1, 0, skew, 1, 0, 0);
            ctx.drawImage(partSide, 0, 0, partSide.width, partSide.height, w * 0.85, 0, depth, h);
            ctx.restore();

            // Face avant
            ctx.drawImage(partFront, 0, 0, partFront.width, partFront.height, 0, 0, w, h);
            ctx.restore();
        }

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const cos = Math.cos(angleY);
            const sin = Math.sin(angleY);
            const skew = sin * 0.45;
            const mirror = cos >= 0 ? 1 : -1;

            ctx.save();
            ctx.translate(canvas.width / 2, canvas.height / 2 + 16);
            ctx.scale(mirror, 1);

            const S = 7;
            const headW = 8 * S;
            const headH = 8 * S;
            const bodyW = 8 * S;
            const bodyH = 12 * S;
            const armW = 4 * S;
            const armH = 12 * S;
            const legW = 4 * S;
            const legH = 12 * S;

            const depth = 4 * S * Math.abs(sin);

            // Jambes
            drawBox(legFront, legSide, -legW - 1, 0, legW, legH, depth, skew);
            drawBox(legFront, legSide, 1, 0, legW, legH, depth, skew);

            // Torse
            drawBox(bodyFront, bodySide, -bodyW / 2, -bodyH, bodyW, bodyH, depth, skew);

            // Bras
            drawBox(armFront, armSide, -bodyW / 2 - armW - 2, -bodyH, armW, armH, depth, skew);
            drawBox(armFront, armSide, bodyW / 2 + 2, -bodyH, armW, armH, depth, skew);

            // Tête
            drawBox(headFront, headSide, -headW / 2, -bodyH - headH, headW, headH, depth, skew);

            // Overlay tête
            ctx.globalAlpha = 0.9;
            ctx.drawImage(headOverlay, 0, 0, 8, 8, -headW / 2, -bodyH - headH, headW, headH);
            ctx.globalAlpha = 1;

            ctx.restore();

            if (autoRotate && !dragging) {
                angleY += 0.018;
            }
            requestAnimationFrame(draw);
        }

        draw();
    };

    container.addEventListener('mousedown', (e) => {
        dragging = true;
        lastX = e.clientX;
        autoRotate = false;
    });
    window.addEventListener('mouseup', () => { dragging = false; });
    window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        angleY += dx * 0.03;
    });
}
