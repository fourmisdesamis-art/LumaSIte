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

// Visualiseur 3D propre (sans artefacts) avec tri des faces visibles
export function createSkinViewer3D(container, skinUrl) {
    container.innerHTML = '';

    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 300;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';

    let angleY = 0.6;
    let dragging = false;
    let lastX = 0;
    let autoRotate = true;

    img.onload = () => {
        function getPart(sx, sy, sw, sh) {
            const c = document.createElement('canvas');
            c.width = sw;
            c.height = sh;
            const p = c.getContext('2d');
            p.imageSmoothingEnabled = false;
            p.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
            return c;
        }

        // Faces avant
        const headFront = getPart(8, 8, 8, 8);
        const headOverlay = getPart(40, 8, 8, 8);
        const bodyFront = getPart(20, 20, 8, 12);
        const armFront = getPart(44, 20, 4, 12);
        const legFront = getPart(4, 20, 4, 12);

        // Faces latérales
        const headSide = getPart(0, 8, 8, 8);
        const bodySide = getPart(28, 20, 4, 12);
        const armSide = getPart(48, 20, 4, 12);
        const legSide = getPart(8, 20, 4, 12);

        // Dessine un bloc (face avant + un côté visible selon l'angle)
        function drawBlock(front, side, x, y, w, h, depth, sideDir) {
            ctx.save();
            ctx.translate(x, y);

            // Côté visible (gauche ou droite selon l'orientation)
            if (depth > 0) {
                const skew = sideDir * 0.45;
                ctx.save();
                ctx.transform(1, 0, skew, 1, 0, 0);
                const sx = sideDir > 0 ? w : -depth;
                ctx.drawImage(side, 0, 0, side.width, side.height, sx, 0, depth, h);
                ctx.restore();
            }

            // Face avant
            ctx.drawImage(front, 0, 0, front.width, front.height, 0, 0, w, h);
            ctx.restore();
        }

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const sin = Math.sin(angleY);
            const cos = Math.cos(angleY);
            const absSin = Math.abs(sin);
            const absCos = Math.abs(cos);

            ctx.save();
            ctx.translate(canvas.width / 2, canvas.height / 2 + 15);

            // Miroir si on voit le personnage de dos
            const flip = cos >= 0 ? 1 : -1;
            ctx.scale(flip, 1);

            const S = 8;
            const headW = 8 * S;
            const headH = 8 * S;
            const bodyW = 8 * S;
            const bodyH = 12 * S;
            const armW = 4 * S;
            const armH = 12 * S;
            const legW = 4 * S;
            const legH = 12 * S;

            const depth = 4 * S * absSin;
            const sideDir = sin >= 0 ? 1 : -1;

            // Jambes
            drawBlock(legFront, legSide, -legW - 2, 0, legW, legH, depth, sideDir);
            drawBlock(legFront, legSide, 2, 0, legW, legH, depth, sideDir);

            // Torse
            drawBlock(bodyFront, bodySide, -bodyW / 2, -bodyH, bodyW, bodyH, depth, sideDir);

            // Bras
            drawBlock(armFront, armSide, -bodyW / 2 - armW - 2, -bodyH, armW, armH, depth, sideDir);
            drawBlock(armFront, armSide, bodyW / 2 + 2, -bodyH, armW, armH, depth, sideDir);

            // Tête
            drawBlock(headFront, headSide, -headW / 2, -bodyH - headH, headW, headH, depth, sideDir);

            // Overlay tête
            ctx.globalAlpha = 0.9;
            ctx.drawImage(
                headOverlay,
                0, 0, 8, 8,
                -headW / 2, -bodyH - headH, headW, headH
            );
            ctx.globalAlpha = 1;

            ctx.restore();

            // Compense la perspective en réduisant légèrement si on est de profil
            // (facultatif, évite un effet trop écrasé quand absCos proche de 0)
            if (autoRotate && !dragging) {
                angleY += 0.018;
            }
            requestAnimationFrame(draw);
        }

        draw();
    };

    img.onerror = () => {
        container.innerHTML = '<p style="font-size:0.8rem;color:#8b8ba7;">Erreur chargement skin</p>';
    };

    img.src = skinUrl;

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
