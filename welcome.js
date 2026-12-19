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
                element.style.setProperty('--reveal-delay', `${Math.min(position, 4) * 80}ms`);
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
                { x: 0.15, y: 0.20, radius: 0.50, speed: 0.22, color: 'rgba(25, 25, 25, 0.055)' },
                { x: 0.85, y: 0.30, radius: 0.45, speed: 0.16, color: 'rgba(90, 90, 90, 0.05)' },
                { x: 0.50, y: 0.90, radius: 0.55, speed: 0.13, color: 'rgba(25, 25, 25, 0.045)' }
            ];
            const motes = Array.from({ length: 24 }, (_, index) => ({
                x: ((index * 37) % 100) / 100,
                y: ((index * 61) % 100) / 100,
                size: 1 + (index % 3) * 0.5,
                speed: 0.16 + (index % 5) * 0.025
            }));

            let width = 0;
            let height = 0;
            let frame = 0;
            let lastTime = 0;
            let pointerX = -1000;
            let pointerY = -1000;

            const resize = () => {
                const ratio = Math.min(window.devicePixelRatio || 1, 2);
                width = window.innerWidth;
                height = window.innerHeight;
                canvas.width = Math.round(width * ratio);
                canvas.height = Math.round(height * ratio);
                context.setTransform(ratio, 0, 0, ratio, 0, 0);
            };

            const pointerMove = (event) => {
                pointerX = event.clientX;
                pointerY = event.clientY;
            };

            const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
            if (finePointer) window.addEventListener('pointermove', pointerMove, { passive: true });

            const draw = (time) => {
                frame = window.requestAnimationFrame(draw);
                if (document.hidden || time - lastTime < 32) return;
                lastTime = time;

                const seconds = time * 0.001;
                context.clearRect(0, 0, width, height);

                context.save();
                context.translate(width / 2, height / 2);
                context.rotate(seconds * 0.08);
                context.strokeStyle = 'rgba(25, 25, 25, 0.08)';
                context.lineWidth = 1;
                context.beginPath();
                context.ellipse(0, 0, width * 0.38, height * 0.20, 0, 0, Math.PI * 2);
                context.stroke();
                context.restore();

                context.save();
                context.translate(width / 2, height / 2);
                context.rotate(-seconds * 0.05);
                context.strokeStyle = 'rgba(90, 90, 90, 0.06)';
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
                    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                    context.fillStyle = gradient;
                    context.fillRect(0, 0, width, height);
                });

                if (pointerX >= 0) {
                    const spotlight = context.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 180);
                    spotlight.addColorStop(0, 'rgba(25, 25, 25, 0.07)');
                    spotlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
                    context.fillStyle = spotlight;
                    context.fillRect(0, 0, width, height);
                }

                context.fillStyle = 'rgba(25, 25, 25, 0.14)';
                motes.forEach((mote, index) => {
                    const x = mote.x * width + Math.sin(seconds * mote.speed + index) * 24;
                    const y = mote.y * height + Math.cos(seconds * mote.speed * 0.7 + index) * 30;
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
                window.removeEventListener('pointermove', pointerMove);
                canvas.remove();
            };
        };

        const initParallax = () => {
            if (!hasAmbient || motionPreference.matches) return;

            const elements = Array.from(document.querySelectorAll(
                '.app-mockup, .step-visual, .sandbox-card, .maker-box, .signature-box, .feature-card'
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
                    const distance = element.classList.contains('app-mockup')
                        ? 34
                        : element.classList.contains('feature-card') ? 16 : 20;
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

        const initTilt = () => {
            const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
            if (motionPreference.matches || !finePointer) return;

            const elements = Array.from(document.querySelectorAll(
                '.app-mockup, .step-visual, .feature-card, .sandbox-list, .bento-card, .plan-card, .post-card, .maker-box, .info-card, .release-body, .signature-box'
            )).filter((element) => !element.classList.contains('reveal'));

            elements.forEach((element) => {
                const strength = element.classList.contains('app-mockup') ? 10 : 6;
                element.setAttribute('data-tilt', '');

                const move = (event) => {
                    const rect = element.getBoundingClientRect();
                    if (!rect.width || !rect.height) return;
                    const x = (event.clientX - rect.left) / rect.width - 0.5;
                    const y = (event.clientY - rect.top) / rect.height - 0.5;
                    element.style.setProperty('--tilt-x', `${(-y * strength).toFixed(2)}deg`);
                    element.style.setProperty('--tilt-y', `${(x * strength).toFixed(2)}deg`);
                    element.style.setProperty('--tilt-scale', '1.02');
                };

                const leave = () => {
                    element.style.setProperty('--tilt-x', '0deg');
                    element.style.setProperty('--tilt-y', '0deg');
                    element.style.setProperty('--tilt-scale', '1');
                };

                element.addEventListener('pointermove', move);
                element.addEventListener('pointerleave', leave);
            });
        };

        const burst = (event) => {
            if (motionPreference.matches) return;

            const x = event.clientX || window.innerWidth / 2;
            const y = event.clientY || window.innerHeight / 2;

            for (let index = 0; index < 8; index += 1) {
                const spark = document.createElement('span');
                const angle = (Math.PI * 2 * index / 8) + Math.random() * 0.35;
                const distance = 45 + Math.random() * 55;
                spark.className = 'motion-spark';
                spark.setAttribute('aria-hidden', 'true');
                spark.style.left = `${x}px`;
                spark.style.top = `${y}px`;
                spark.style.setProperty('--spark-x', `${Math.cos(angle) * distance}px`);
                spark.style.setProperty('--spark-y', `${Math.sin(angle) * distance}px`);
                spark.style.setProperty('--spark-rotate', `${Math.random() * 240 - 120}deg`);
                document.body.appendChild(spark);
                setTimeout(() => spark.remove(), 700);
            }
        };

        const animateGroup = (selector) => {
            document.querySelectorAll(selector).forEach((item, index) => {
                item.classList.remove('motion-filter-in');
                item.style.setProperty('--filter-delay', `${index * 35}ms`);
                void item.offsetWidth;
                item.classList.add('motion-filter-in');
                setTimeout(() => item.classList.remove('motion-filter-in'), 500 + index * 35);
            });
        };

        const initInteractions = () => {
            if (motionPreference.matches) return;

            document.addEventListener('click', (event) => {
                const target = event.target;
                if (!target || typeof target.closest !== 'function') return;

                const interactive = target.closest('.mock-row, .mini-pill, .filter-tab, .toggle-btn, .blog-pill, .energy-btn');
                if (!interactive) return;

                burst(event);
                interactive.classList.remove('motion-tap');
                void interactive.offsetWidth;
                interactive.classList.add('motion-tap');
                setTimeout(() => interactive.classList.remove('motion-tap'), 400);

                if (interactive.classList.contains('mini-pill')) {
                    setTimeout(() => animateGroup('.mock-row'), 200);
                }
                if (interactive.classList.contains('filter-tab')) animateGroup('.sandbox-item');
                if (interactive.classList.contains('blog-pill')) animateGroup('.post-card');
                if (interactive.classList.contains('toggle-btn')) animateGroup('.price-amount');
            });
        };

        initReveals();
        initHeader();
        initInteractions();

        if (!motionPreference.matches) {
            initTilt();
            if (hasAmbient) {
                createAmbient();
                initParallax();
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})();
