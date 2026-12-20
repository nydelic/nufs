(function () {
	'use strict';

	// --- Theme toggle ---
	var themeBtn = document.getElementById('theme-toggle');
	var root = document.documentElement;

	function currentTheme() {
		var explicit = root.dataset.theme;
		if (explicit === 'dark' || explicit === 'light') return explicit;
		return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
			? 'dark'
			: 'light';
	}

	function syncThemeLabel() {
		if (!themeBtn) return;
		themeBtn.textContent = currentTheme() === 'dark' ? 'Light' : 'Dark';
	}

	if (themeBtn) {
		syncThemeLabel();
		themeBtn.addEventListener('click', function () {
			var next = currentTheme() === 'dark' ? 'light' : 'dark';
			root.dataset.theme = next;
			try {
				localStorage.setItem('nufs-theme', next);
			} catch (e) {}
			syncThemeLabel();
		});
	}

	// --- Clipboard helper ---
	function copyText(text, btn) {
		var original = btn.textContent;
		function markCopied() {
			btn.textContent = 'Copied';
			btn.classList.add('is-copied');
			setTimeout(function () {
				btn.textContent = original;
				btn.classList.remove('is-copied');
			}, 1400);
		}
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(markCopied).catch(function () {});
			return;
		}
		var ta = document.createElement('textarea');
		ta.value = text;
		ta.style.position = 'fixed';
		ta.style.opacity = '0';
		document.body.appendChild(ta);
		ta.select();
		try {
			document.execCommand('copy');
			markCopied();
		} catch (e) {}
		document.body.removeChild(ta);
	}

	// --- Install command tabs ---
	var INSTALL_CMDS = {
		server: 'pnpm add @nufs/server @nufs/common ws',
		client: 'pnpm add @nufs/client @nufs/common',
		svelte: 'pnpm add @nufs/client-svelte @nufs/client @nufs/common',
		common: 'pnpm add @nufs/common'
	};
	var installTabs = document.querySelectorAll('[data-install-tab]');
	var installCmdEl = document.getElementById('install-cmd');
	var installCopyBtn = document.getElementById('install-copy');

	installTabs.forEach(function (tab) {
		tab.addEventListener('click', function () {
			var key = tab.getAttribute('data-install-tab');
			installTabs.forEach(function (t) {
				t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
			});
			if (installCmdEl && INSTALL_CMDS[key]) {
				installCmdEl.textContent = INSTALL_CMDS[key];
			}
		});
	});

	if (installCopyBtn && installCmdEl) {
		installCopyBtn.addEventListener('click', function () {
			copyText(installCmdEl.textContent.trim(), installCopyBtn);
		});
	}

	// --- Command lifecycle inspector ---
	var STEPS = [
		{
			badge: 'STEP 01 / 05',
			desc: 'Client A sends <code>{ id: "increment", data: { amount: 2 } }</code> over its subscribed WebSocket connection to <code>ws://host/counter</code>.',
			serverTag: 'SERVER ONLY',
			wireTag: 'INBOUND',
			serverLines: [
				'{',
				'  "type": "counter",',
				'  "state": {',
				'    "count": 3,',
				'    "secretSeed": "s3cr3t"   // never sent to clients',
				'  },',
				'  "events": [',
				'    { "id": "increment", "diff": [{ "op": "replace", "path": ["count"], "value": 3 }] }',
				'  ]',
				'}'
			],
			wireLines: [
				'// Client A → Server (ws://host/counter)',
				{ text: 'command: {', hl: true },
				{ text: '  "id": "increment",', hl: true },
				{ text: '  "data": { "amount": 2 }', hl: true },
				{ text: '}', hl: true },
				'',
				'// Room store/instance-1 subscribers:',
				'//   Client A  { count: 3 }   (waiting for ack)',
				'//   Client B  { count: 3 }   (idle)'
			]
		},
		{
			badge: 'STEP 02 / 05',
			desc: 'The per-instance <code>fastq</code> queue (<code>concurrency: 1</code>) locks execution for <code>instance-1</code>, eliminating race conditions without external locks.',
			serverTag: 'QUEUE LOCKED',
			wireTag: 'QUEUED',
			serverLines: [
				{ text: '// fastq("instance-1", concurrency: 1)', hl: true },
				{ text: '// Active job: increment({ amount: 2 })', hl: true },
				{ text: '// Replaying 1 event over initial snapshot → count: 3', hl: true },
				'',
				'before hooks: running (blocking: true awaited)',
				'state.current: { count: 3, secretSeed: "s3cr3t" }'
			],
			wireLines: [
				'// Room store/instance-1',
				'Client A → command queued  (#1 active)',
				'Client B → command arrives (#2 waits cleanly)',
				'',
				'// Zero overlapping writes to instance-1',
				'// No Redis lock or manual mutex required'
			]
		},
		{
			badge: 'STEP 03 / 05',
			desc: '<code>isPositiveAmount</code> validates synchronously (throwing <code>CommandValidationError</code> on invalid input). <code>addAmount</code> mutates the Immer <code>StateDraft</code>.',
			serverTag: 'IMMER DRAFT',
			wireTag: 'PROCESSING',
			serverLines: [
				'validateCommand(isPositiveAmount) // 2 > 0 ✓',
				'',
				'mut(addAmount, 2):',
				{ text: '  stateDraft.count = 3 + 2  // → 5', hl: true },
				'  stateDraft.secretSeed     // untouched ("s3cr3t")',
				'',
				'return state.current.count  // 5'
			],
			wireLines: [
				'// Invalid preconditions abort cleanly:',
				'//   throw new CommandValidationError(...)',
				'//   → { success: false, message: "..." }',
				'',
				'// Current command passed validation.',
				'// Awaiting draft finalization & persistence...'
			]
		},
		{
			badge: 'STEP 04 / 05',
			desc: 'Immer finalizes the draft into a minimal <code>Patch[]</code> diff, appends a <code>StateEvent</code> to <code>instance.events</code>, runs <code>after</code> hooks, and calls <code>persistStoreInstance</code>.',
			serverTag: 'PERSISTED',
			wireTag: 'COMMITTED',
			serverLines: [
				'{',
				'  "type": "counter",',
				'  "state": {',
				{ text: '    "count": 5,', hl: true },
				'    "secretSeed": "s3cr3t"   // still server-only',
				'  },',
				'  "events": [',
				'    { "id": "increment", "diff": [{ "op": "replace", "path": ["count"], "value": 3 }] },',
				{ text: '    { "id": "increment", "diff": [{ "op": "replace", "path": ["count"], "value": 5 }] }', hl: true },
				'  ]',
				'}'
			],
			wireLines: [
				'// storage.persistStoreInstance("instance-1", instance)',
				'✓ Appended StateEvent #2 to history',
				'✓ after hooks triggered (blocking or fire-and-forget)',
				'',
				'// Next: compute tailored ObfuscatedState',
				'// for each subscribed user in store/instance-1'
			]
		},
		{
			badge: 'STEP 05 / 05',
			desc: '<code>buildObfuscatedState</code> strips <code>secretSeed</code> for every subscriber, pushes <code>stateUpdate</code> to the room, and acks Client A with <code>{ success: true, result: 5 }</code>.',
			serverTag: 'SYNCED',
			wireTag: 'BROADCAST + ACK',
			serverLines: [
				'buildObfuscatedState({ state, meta }):',
				'  input:  { count: 5, secretSeed: "s3cr3t" }',
				{ text: '  output: { count: 5 }   // secretSeed stripped', hl: true },
				'',
				'// Raw Server State remains intact on server.',
				'// Queue advances to next waiting command.'
			],
			wireLines: [
				'// Server → Room store/instance-1',
				{ text: 'stateUpdate → Client A: { "count": 5 }', hl: true },
				{ text: 'stateUpdate → Client B: { "count": 5 }', hl: true },
				'',
				'// Server → Client A (command acknowledgement)',
				{ text: 'ack: { "success": true, "result": 5 }', hl: true }
			]
		}
	];

	function escapeHtml(str) {
		return str
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;');
	}

	function renderLines(lines) {
		return lines
			.map(function (line) {
				if (typeof line === 'string') return escapeHtml(line);
				return '<span class="hl-line">' + escapeHtml(line.text) + '</span>';
			})
			.join('\n');
	}

	var stepTabs = Array.prototype.slice.call(document.querySelectorAll('[data-step]'));
	var stepBadge = document.getElementById('step-badge');
	var stepDesc = document.getElementById('step-description');
	var serverTag = document.getElementById('server-tag');
	var wireTag = document.getElementById('wire-tag');
	var serverView = document.getElementById('server-state-view');
	var wireView = document.getElementById('wire-view');
	var prevBtn = document.getElementById('step-prev');
	var nextBtn = document.getElementById('step-next');
	var activeStep = 0;

	function setStep(idx) {
		activeStep = (idx + STEPS.length) % STEPS.length;
		var s = STEPS[activeStep];
		stepTabs.forEach(function (t, i) {
			t.setAttribute('aria-selected', i === activeStep ? 'true' : 'false');
		});
		if (stepBadge) stepBadge.textContent = s.badge;
		if (stepDesc) stepDesc.innerHTML = s.desc;
		if (serverTag) serverTag.textContent = s.serverTag;
		if (wireTag) wireTag.textContent = s.wireTag;
		if (serverView) serverView.innerHTML = '<code>' + renderLines(s.serverLines) + '</code>';
		if (wireView) wireView.innerHTML = '<code>' + renderLines(s.wireLines) + '</code>';
	}

	stepTabs.forEach(function (tab, idx) {
		tab.addEventListener('click', function () {
			setStep(idx);
		});
		tab.addEventListener('keydown', function (e) {
			if (e.key === 'ArrowRight') {
				e.preventDefault();
				setStep(idx + 1);
				stepTabs[activeStep].focus();
			} else if (e.key === 'ArrowLeft') {
				e.preventDefault();
				setStep(idx - 1);
				stepTabs[activeStep].focus();
			}
		});
	});

	if (prevBtn) {
		prevBtn.addEventListener('click', function () {
			setStep(activeStep - 1);
		});
	}
	if (nextBtn) {
		nextBtn.addEventListener('click', function () {
			setStep(activeStep + 1);
		});
	}

	// --- Walkthrough code tabs ---
	var codeTabs = Array.prototype.slice.call(document.querySelectorAll('[data-code-tab]'));
	var codePanels = Array.prototype.slice.call(document.querySelectorAll('[data-code-panel]'));
	var codeCopyBtn = document.getElementById('code-copy');

	function setCodeTab(key) {
		codeTabs.forEach(function (t) {
			t.setAttribute('aria-selected', t.getAttribute('data-code-tab') === key ? 'true' : 'false');
		});
		codePanels.forEach(function (p) {
			p.hidden = p.getAttribute('data-code-panel') !== key;
		});
	}

	codeTabs.forEach(function (tab) {
		tab.addEventListener('click', function () {
			setCodeTab(tab.getAttribute('data-code-tab'));
		});
	});

	if (codeCopyBtn) {
		codeCopyBtn.addEventListener('click', function () {
			var activePanel = codePanels.find(function (p) {
				return !p.hidden;
			});
			if (!activePanel) return;
			var codeEl = activePanel.querySelector('pre code');
			if (codeEl) {
				copyText(codeEl.textContent, codeCopyBtn);
			}
		});
	}
})();
