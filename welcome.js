(() => {
    const start = () => {
        const page = document.body;
        if (!page || !page.hasAttribute('data-cinematic')) return;

        const motionPreference = window.matchMedia
            ? window.matchMedia('(prefers-reduced-motion: reduce)')
            : { matches: false };
        const hasAmbient = page.getAttribute('data-cinematic') !== 'minimal';
        const reveals = Array.from(document.querySelectorAll('.reveal'));

        const showReveals = () => {
            reveals.forEach((element) => element.classList.add('visible'));
        };

        const initReveals = () => {
            if (motionPreference.matches) {
                showReveals();
                return;
            }

            page.classList.add('cinematic-ready');

            if (!('IntersectionObserver' in window)) {
                showReveals();
                return;
            }

            const groups = new Map();
            reveals.forEach((element) => {
                const position = groups.get(element.parentElement) || 0;
                element.style.setProperty('--reveal-delay', `${Math.min(position, 4) * 70}ms`);
                groups.set(element.parentElement, position + 1);
            });

            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                });
            }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

            reveals.forEach((element) => observer.observe(element));
        };

        const initHeader = () => {
            const header = document.querySelector('header');
            if (!header) return;

            const update = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
            update();
            window.addEventListener('scroll', update, { passive: true });
        };

        const createAmbient = () => {
            const canvas = document.createElement('canvas');
            canvas.className = 'cinematic-ambient';
            canvas.setAttribute('aria-hidden', 'true');
            document.body.prepend(canvas);

            const context = canvas.getContext('2d');
            if (!context) {
                canvas.remove();
                return;
            }

            const orbs = [
                { x: 0.14, y: 0.18, radius: 0.46, speed: 0.22, color: 'rgba(30, 77, 59, 0.16)' },
                { x: 0.88, y: 0.32, radius: 0.42, speed: 0.16, color: 'rgba(20, 31, 28, 0.10)' },
                { x: 0.48, y: 0.92, radius: 0.52, speed: 0.13, color: 'rgba(30, 77, 59, 0.10)' }
            ];
            const motes = Array.from({ length: 30 }, (_, index) => ({
                x: ((index * 37) % 100) / 100,
                y: ((index * 61) % 100) / 100,
                size: 1 + (index % 3) * 0.5,
                speed: 0.16 + (index % 5) * 0.025
            }));

            let width = 0;
            let height = 0;
            let frame = 0;
            let lastTime = 0;

            const resize = () => {
                const ratio = Math.min(window.devicePixelRatio || 1, 2);
                width = window.innerWidth;
                height = window.innerHeight;
                canvas.width = Math.round(width * ratio);
                canvas.height = Math.round(height * ratio);
                context.setTransform(ratio, 0, 0, ratio, 0, 0);
            };

            const draw = (time) => {
                frame = window.requestAnimationFrame(draw);
                if (document.hidden || time - lastTime < 33) return;
                lastTime = time;

                const seconds = time * 0.001;
                context.clearRect(0, 0, width, height);

                context.save();
                context.translate(width / 2, height / 2);
                context.rotate(seconds * 0.04);
                context.strokeStyle = 'rgba(30, 77, 59, 0.10)';
                context.lineWidth = 1;
                context.beginPath();
                context.ellipse(0, 0, width * 0.38, height * 0.20, 0, 0, Math.PI * 2);
                context.stroke();
                context.restore();

                context.save();
                context.translate(width / 2, height / 2);
                context.rotate(-seconds * 0.03);
                context.strokeStyle = 'rgba(20, 31, 28, 0.07)';
                context.beginPath();
                context.ellipse(0, 0, width * 0.28, height * 0.34, 0, 0, Math.PI * 2);
                context.stroke();
                context.restore();

                orbs.forEach((orb, index) => {
                    const x = orb.x * width + Math.sin(seconds * orb.speed + index) * width * 0.08;
                    const y = orb.y * height + Math.cos(seconds * orb.speed * 0.8 + index) * height * 0.09;
                    const radius = Math.max(width, height) * orb.radius;
                    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
                    gradient.addColorStop(0, orb.color);
                    gradient.addColorStop(1, 'rgba(249, 247, 242, 0)');
                    context.fillStyle = gradient;
                    context.fillRect(0, 0, width, height);
                });

                context.fillStyle = 'rgba(30, 77, 59, 0.16)';
                motes.forEach((mote, index) => {
                    const x = mote.x * width + Math.sin(seconds * mote.speed + index) * 32;
                    const y = mote.y * height + Math.cos(seconds * mote.speed * 0.7 + index) * 42;
                    context.beginPath();
                    context.arc(x, y, mote.size, 0, Math.PI * 2);
                    context.fill();
                });
            };

            resize();
            window.addEventListener('resize', resize);
            frame = window.requestAnimationFrame(draw);

            return () => {
                window.cancelAnimationFrame(frame);
                window.removeEventListener('resize', resize);
                canvas.remove();
            };
        };

        const initParallax = () => {
            if (motionPreference.matches) return;

            const elements = Array.from(document.querySelectorAll(
                '.hero-reel, .step-visual, .sandbox-card, .maker-box, .signature-box, .feature-card'
            ));
            if (!elements.length) return;

            elements.forEach((element) => element.setAttribute('data-parallax', ''));
            let scheduled = false;

            const update = () => {
                scheduled = false;
                const viewport = window.innerHeight || 1;

                elements.forEach((element) => {
                    const rect = element.getBoundingClientRect();
                    if (rect.bottom < -120 || rect.top > viewport + 120) return;

                    const progress = (rect.top + rect.height / 2 - viewport / 2) / viewport;
                    const distance = element.classList.contains('hero-reel')
                        ? 34
                        : element.classList.contains('feature-card') ? 14 : 18;
                    element.style.setProperty('--parallax-y', `${(-progress * distance).toFixed(2)}px`);
                });
            };

            const requestUpdate = () => {
                if (scheduled) return;
                scheduled = true;
                window.requestAnimationFrame(update);
            };

            update();
            window.addEventListener('scroll', requestUpdate, { passive: true });
            window.addEventListener('resize', requestUpdate);
        };

        initReveals();
        initHeader();

        if (!motionPreference.matches && hasAmbient) {
            createAmbient();
            initParallax();
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})();
