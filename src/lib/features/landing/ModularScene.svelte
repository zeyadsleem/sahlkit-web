<script lang="ts">
	import { onMount } from 'svelte';
	import { Boxes, Palette } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { Button } from '#lib/components/ui/button/index.ts';

	// Interactive 3D explainer: one core, independent modules around it.
	// Three.js loads lazily, only when this scene mounts and WebGL works.
	let host: HTMLDivElement;
	let exploded = $state(false);
	let paletteIdx = $state(0);
	let ready = $state(false);
	let fallback = $state(false);

	const modules = [
		{ label: () => m.scene_mod_booking(), angle: 90 },
		{ label: () => m.scene_mod_store(), angle: 162 },
		{ label: () => m.scene_mod_customers(), angle: 234 },
		{ label: () => m.scene_mod_notifications(), angle: 306 },
		{ label: () => m.scene_mod_roles(), angle: 18 }
	];
	const palettes = [
		[0x0f766e, 0xd9a441, 0x2a9d8f, 0xe76f51, 0x457b9d, 0x8a7ca8],
		[0x4f46e5, 0xf97316, 0x06b6d4, 0xec4899, 0x84cc16, 0xfacc15],
		[0x7c3aed, 0x34d399, 0xf59e0b, 0x38bdf8, 0xfb7185, 0xa3e635]
	];

	let applyState: (() => void) | undefined;

	function toggleExplode() {
		exploded = !exploded;
		applyState?.();
	}
	function cyclePalette() {
		paletteIdx = (paletteIdx + 1) % palettes.length;
		applyState?.();
	}

	onMount(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			fallback = true;
			return;
		}
		let disposed = false;
		let cleanup: (() => void) | undefined;

		(async () => {
			let THREE: typeof import('three');
			try {
				THREE = await import('three');
			} catch {
				fallback = true;
				return;
			}
			if (disposed) return;

			let renderer: InstanceType<typeof THREE.WebGLRenderer>;
			try {
				renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
			} catch {
				fallback = true;
				return;
			}
			const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 2);
			renderer.setPixelRatio(dpr);
			renderer.domElement.style.touchAction = 'pan-y';
			renderer.domElement.setAttribute('aria-label', m.scene_fallback());
			host.appendChild(renderer.domElement);

			const scene = new THREE.Scene();
			const camera = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 100);
			camera.position.set(0, 2.6, 8.4);
			camera.lookAt(0, 0, 0);

			const ambient = new THREE.AmbientLight(0xffffff, 0.85);
			const key = new THREE.DirectionalLight(0xffffff, 2.2);
			key.position.set(4, 6, 5);
			const rim = new THREE.DirectionalLight(0xffffff, 0.9);
			rim.position.set(-5, 2, -4);
			scene.add(ambient, key, rim);

			const root = new THREE.Group();
			root.rotation.x = 0.32;
			scene.add(root);

			const dark = () => document.documentElement.classList.contains('dark');
			const materials: InstanceType<typeof THREE.MeshStandardMaterial>[] = [];
			const makeMat = (i: number) => {
				const mat = new THREE.MeshStandardMaterial({
					color: palettes[paletteIdx][i],
					roughness: 0.35,
					metalness: 0.08,
					flatShading: true
				});
				materials[i] = mat;
				return mat;
			};

			// Core: one shared nucleus.
			const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), makeMat(0));
			root.add(core);
			const coreWire = new THREE.LineSegments(
				new THREE.EdgesGeometry(core.geometry),
				new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
			);
			core.add(coreWire);

			// Modules: rounded-feel boxes on a ring, each with its own color.
			type Mod = {
				group: InstanceType<typeof THREE.Group>;
				home: InstanceType<typeof THREE.Vector3>;
				out: InstanceType<typeof THREE.Vector3>;
				spin: number;
			};
			const mods: Mod[] = modules.map((mod, i) => {
				const rad = (mod.angle * Math.PI) / 180;
				const group = new THREE.Group();
				const size = 0.92;
				const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), makeMat(i + 1));
				const edges = new THREE.LineSegments(
					new THREE.EdgesGeometry(box.geometry),
					new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
				);
				box.add(edges);
				// A small cap marks each module's public interface.
				const cap = new THREE.Mesh(
					new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20),
					new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
				);
				cap.position.y = size / 2 + 0.06;
				group.add(box, cap);
				group.rotation.y = -rad;
				root.add(group);
				return {
					group,
					home: new THREE.Vector3(Math.cos(rad) * 1.85, Math.sin(i * 2.4) * 0.22, Math.sin(rad) * 1.85),
					out: new THREE.Vector3(Math.cos(rad) * 3.05, Math.sin(i * 2.4) * 0.65, Math.sin(rad) * 3.05),
					spin: 0.25 + i * 0.07
				};
			});

			// Faint ring showing the single deploy boundary.
			const ringPts: InstanceType<typeof THREE.Vector3>[] = [];
			for (let i = 0; i <= 96; i++) {
				const a = (i / 96) * Math.PI * 2;
				ringPts.push(new THREE.Vector3(Math.cos(a) * 2.55, -1.25, Math.sin(a) * 2.55));
			}
			const ring = new THREE.Line(
				new THREE.BufferGeometry().setFromPoints(ringPts),
				new THREE.LineBasicMaterial({ transparent: true, opacity: 0.4 })
			);
			scene.add(ring);

			let target = 0; // 0 assembled, 1 exploded
			let progress = 0;
			let rotY = 0.5;
			let rotX = 0.32;
			let velY = 0.004;
			let dragging = false;
			let lastX = 0;
			let lastY = 0;
			let visible = true;
			let raf = 0;
			let idleFrames = 0;

			const paint = () => {
				materials.forEach((mat, i) => mat.color.setHex(palettes[paletteIdx][i]));
				(ring.material as InstanceType<typeof THREE.LineBasicMaterial>).color.setHex(
					dark() ? 0x9fd8cf : 0x0f766e
				);
				ambient.intensity = dark() ? 0.65 : 0.85;
			};
			applyState = () => {
				target = exploded ? 1 : 0;
				paint();
				wake();
			};

			const resize = () => {
				const w = host.clientWidth;
				const h = host.clientHeight;
				if (!w || !h) return;
				renderer.setSize(w, h);
				camera.aspect = w / h;
				camera.updateProjectionMatrix();
				wake();
			};

			function frame() {
				raf = 0;
				if (!visible || disposed) return;
				progress += (target - progress) * 0.07;
				if (Math.abs(target - progress) < 0.001) progress = target;
				if (!dragging) {
					rotY += velY;
					velY += (0.004 - velY) * 0.02;
				}
				root.rotation.y = rotY;
				root.rotation.x = rotX;
				const t = performance.now() / 1000;
				core.rotation.y = t * 0.25;
				core.rotation.x = Math.sin(t * 0.6) * 0.15;
				const ease = progress * progress * (3 - 2 * progress);
				for (const mod of mods) {
					mod.group.position.lerpVectors(mod.home, mod.out, ease);
					mod.group.position.y += Math.sin(t * 1.3 + mod.spin * 9) * 0.05;
					mod.group.rotation.y += 0.003 * mod.spin * (1 + ease);
				}
				renderer.render(scene, camera);
				// Keep rendering only while something moves or the user just acted.
				if (dragging || progress !== target || idleFrames < 240) {
					idleFrames++;
					raf = requestAnimationFrame(frame);
				}
			}
			function wake() {
				idleFrames = 0;
				if (!raf && visible && !disposed) raf = requestAnimationFrame(frame);
			}

			const el = renderer.domElement;
			const onDown = (e: PointerEvent) => {
				dragging = true;
				lastX = e.clientX;
				lastY = e.clientY;
				el.setPointerCapture(e.pointerId);
				wake();
			};
			const onMove = (e: PointerEvent) => {
				if (!dragging) return;
				const dx = e.clientX - lastX;
				const dy = e.clientY - lastY;
				lastX = e.clientX;
				lastY = e.clientY;
				rotY += dx * 0.008;
				rotX = Math.max(-0.1, Math.min(0.85, rotX + dy * 0.005));
				velY = dx * 0.0006;
				wake();
			};
			const onUp = () => {
				dragging = false;
				wake();
			};
			el.addEventListener('pointerdown', onDown);
			el.addEventListener('pointermove', onMove);
			el.addEventListener('pointerup', onUp);
			el.addEventListener('pointercancel', onUp);

			const io = new IntersectionObserver(
				(entries) => {
					visible = entries[0]?.isIntersecting ?? true;
					if (visible) wake();
				},
				{ threshold: 0.05 }
			);
			io.observe(host);
			const ro = new ResizeObserver(resize);
			ro.observe(host);
			const mo = new MutationObserver(() => {
				paint();
				wake();
			});
			mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

			paint();
			resize();
			ready = true;
			wake();

			cleanup = () => {
				io.disconnect();
				ro.disconnect();
				mo.disconnect();
				if (raf) cancelAnimationFrame(raf);
				el.removeEventListener('pointerdown', onDown);
				el.removeEventListener('pointermove', onMove);
				el.removeEventListener('pointerup', onUp);
				el.removeEventListener('pointercancel', onUp);
				scene.traverse((obj) => {
					const mesh = obj as InstanceType<typeof THREE.Mesh>;
					mesh.geometry?.dispose?.();
					const mat = mesh.material as InstanceType<typeof THREE.Material> | undefined;
					mat?.dispose?.();
				});
				renderer.dispose();
				el.remove();
			};
		})();

		return () => {
			disposed = true;
			applyState = undefined;
			cleanup?.();
		};
	});
</script>

<figure class="relative">
	<div
		bind:this={host}
		class="relative aspect-[4/3] w-full cursor-grab overflow-hidden rounded-lg bg-gradient-to-br from-primary/10 via-transparent to-gold/15 ring-1 ring-primary/10 active:cursor-grabbing [&>canvas]:block [&>canvas]:size-full"
		role="img"
		aria-label={m.scene_fallback()}
	>
		{#if fallback || !ready}
			<!-- Static fallback: same idea, no WebGL needed. -->
			<div class="absolute inset-0 grid place-items-center p-6" aria-hidden={ready}>
				<div class="relative size-56 max-w-full sm:size-64">
					<div
						class="absolute top-1/2 left-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-primary text-center text-sm font-bold text-primary-foreground shadow-lift"
					>
						{m.scene_core()}
					</div>
					{#each modules as mod, i (mod.label())}
						{@const rad = (mod.angle * Math.PI) / 180}
						<div
							class="absolute grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg text-center type-label-md font-semibold text-white shadow-lift"
							style="left:{50 + Math.cos(rad) * 38}%;top:{50 - Math.sin(rad) * 38}%;background:#{palettes[paletteIdx][
								i + 1
							]
								.toString(16)
								.padStart(6, '0')}"
						>
							{mod.label()}
						</div>
					{/each}
				</div>
			</div>
		{/if}
		<span
			class="pointer-events-none absolute end-3 bottom-3 rounded-full bg-background/70 px-3 py-1 type-label-md text-muted-foreground backdrop-blur"
		>
			{m.scene_hint()}
		</span>
	</div>

	<figcaption class="mt-4 text-center lg:text-start">
		<p class="type-label-lg">{m.scene_title()}</p>
		<p class="mt-1 text-sm leading-relaxed text-muted-foreground">{m.scene_body()}</p>
		<ul class="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 type-label-md text-muted-foreground lg:justify-start">
			<li class="flex items-center gap-1.5">
				<span
					class="size-2.5 rounded-full"
					style="background:#{palettes[paletteIdx][0].toString(16).padStart(6, '0')}"
				></span>{m.scene_core()}
			</li>
			{#each modules as mod, i (mod.label())}
				<li class="flex items-center gap-1.5">
					<span
						class="size-2.5 rounded-sm"
						style="background:#{palettes[paletteIdx][i + 1].toString(16).padStart(6, '0')}"
					></span>{mod.label()}
				</li>
			{/each}
		</ul>
		<div class="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
			<Button size="sm" onclick={toggleExplode} aria-pressed={exploded}>
				<Boxes class="size-4" />
				{exploded ? m.scene_assemble() : m.scene_explode()}
			</Button>
			<Button size="sm" variant="outline" onclick={cyclePalette}>
				<Palette class="size-4" />
				{m.scene_color()}
			</Button>
		</div>
	</figcaption>
</figure>
