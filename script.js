// theme toggle logic
const modeSwitch = document.getElementById('modeSwitch');

function applyTheme(dark) {
    if (dark) document.body.classList.add('dark');
    else document.body.classList.remove('dark');
}

modeSwitch.addEventListener('change', () => {
    applyTheme(modeSwitch.checked);
    localStorage.setItem('darkMode', modeSwitch.checked);
});

// initialize theme from storage
const stored = localStorage.getItem('darkMode');
if (stored === 'true') {
    modeSwitch.checked = true;
    applyTheme(true);
}

// typing effect
const typingElement = document.querySelector('.typing');
if (typingElement) {
    const phrases = JSON.parse(typingElement.dataset.phrases);
    let idx = 0;
    let charIdx = 0;
    let typing = true;

    function type() {
        const current = phrases[idx];
        if (typing) {
            typingElement.textContent = current.slice(0, charIdx);
            charIdx++;
            if (charIdx > current.length) {
                typing = false;
                setTimeout(type, 1500);
                return;
            }
        } else {
            charIdx--;
            typingElement.textContent = current.slice(0, charIdx);
            if (charIdx === 0) {
                typing = true;
                idx = (idx + 1) % phrases.length;
            }
        }
        setTimeout(type, 100);
    }
    type();
}

// tab logic
const tabButtons = document.querySelectorAll('.tab-button');
const tabContents = document.querySelectorAll('.tab-content');

tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        tabButtons.forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.target;
        tabContents.forEach(tc => {
            tc.style.display = tc.id === target ? 'block':'none';
        });
    });
});


// simple GSAP animations for hero shapes or heading
if (window.gsap) {
    gsap.from('.hero-content', {opacity:0, y:50, duration:1});
    gsap.to('.hero-bg::before', {rotation:360, repeat:-1, duration:20, ease:'none'});
}

// placeholder for editor initialization
// e.g. CodeMirror or Monaco could be loaded here later

// code analysis interaction with backend
const analyzeBtn = document.getElementById('analyze-btn');
let codeInput = document.getElementById('code-input');
const langSelect = document.getElementById('lang-select');
const resultContainer = document.getElementById('analysis-result');
let editor = null;
const langCustom = document.getElementById('lang-custom');

// dynamically populate languages from backend
async function loadLanguages() {
    try {
        const res = await fetch('http://localhost:5000/languages');
        if (!res.ok) throw new Error(res.statusText);
        const list = await res.json();
        langSelect.innerHTML = '';
        list.forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.id;
            opt.textContent = l.name;
            langSelect.appendChild(opt);
        });
        const other = document.createElement('option');
        other.value = 'custom';
        other.textContent = 'Other (enter ID)';
        langSelect.appendChild(other);
        // select first language by default
        if (langSelect.options.length > 0) {
            langSelect.selectedIndex = 0;
            langSelect.dispatchEvent(new Event('change'));
        }
    } catch (e) {
        console.error('failed to load languages', e);
    }
}

loadLanguages();

// initialize CodeMirror on the textarea
if (codeInput) {
    editor = CodeMirror.fromTextArea(codeInput, {
        lineNumbers: true,
        mode: 'javascript',
        theme: 'default',
        viewportMargin: Infinity,
        lineWrapping: true,
        tabSize: 4
    });
    // adjust height of editor wrapper
    editor.getWrapperElement().style.height = '600px';

    // update mode when language changes
    langSelect.addEventListener('change', () => {
        const value = langSelect.value;
        // show/hide custom input when selecting "Other"
        if (value === 'custom') {
            langCustom.style.display = 'inline-block';
        } else {
            langCustom.style.display = 'none';
        }

        const langText = langSelect.options[langSelect.selectedIndex].text;
        let mode = 'javascript';
        if (langText.includes('C++') || langText.includes('C (')) mode = 'text/x-csrc';
        if (langText.includes('Java')) mode = 'text/x-java';
        if (langText.includes('Python')) mode = 'python';
        editor.setOption('mode', mode);
    });
}

if (analyzeBtn && editor && langSelect && resultContainer) {
    analyzeBtn.addEventListener('click', async () => {
        const code = editor.getValue();
        let language_id;
        if (langSelect.value === 'custom') {
            language_id = parseInt(langCustom.value, 10);
        } else {
            language_id = parseInt(langSelect.value, 10);
        }
        resultContainer.textContent = 'Running...';

        try {
            const res = await fetch('http://localhost:5000/analyze', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ code, language_id })
            });
            if (!res.ok) throw new Error(`Server returned ${res.status}`);
            const data = await res.json();
            // pretty-print some of the Judge0 response
            let out = '';
            if (data.stdout) out += `Output:\n${data.stdout}\n`;
            if (data.stderr) out += `Error:\n${data.stderr}\n`;
            if (data.compile_output) out += `Compile:\n${data.compile_output}\n`;
            if (!out) out = 'No output returned.';
            resultContainer.textContent = out;

            // show avatar for errors
            if (data.stderr || data.compile_output) showErrorAvatar('Error');

            // provide a simple explanation based on error content
            const explanationEl = document.getElementById('analysis-explanation');
            if (data.stderr || data.compile_output) {
                const explanation = classifyError(data.stderr || data.compile_output);
                if (explanation) {
                    if (explanationEl) explanationEl.textContent = explanation;
                    showToast(explanation);
                }
            } else {
                if (explanationEl) explanationEl.textContent = ''; // clear previous
            }
        } catch (err) {
            resultContainer.textContent = `Request failed: ${err.message}`;
            showToast('Analysis failed');
        }
    });
}

// basic classification of error text to provide a high‑level explanation
function classifyError(text) {
    if (!text) return '';
    const lower = text.toLowerCase();
    if (lower.includes('syntax') || lower.includes('expected') || lower.includes(';')) {
        return 'Looks like a syntax error. Check your code syntax and missing characters.';
    }
    if (lower.includes('reference') || lower.includes('undefined') || lower.includes('not defined')) {
        return 'Possible runtime error: using a variable or function that is not defined.';
    }
    if (lower.includes('segmentation') || lower.includes('memory')) {
        return 'Memory issue detected; watch for null pointers or out-of-bounds access.';
    }
    if (lower.includes('exception')) {
        return 'A runtime exception occurred; examine the stack trace for clues.';
    }
    // default fallback
    return 'An error occurred; examine the output above for details.';
}

// AI error avatar simulation
function showErrorAvatar(message) {
    const avatar = document.getElementById('error-avatar');
    if (!avatar) return;
    avatar.textContent = message;
    avatar.style.display = 'block';
    setTimeout(()=>{
        avatar.style.display = 'none';
    }, 3000);
}

// heatmap overlay helper
function highlightLine(lineNumber, type) {
    const heatmap = document.getElementById('debug-heatmap');
    if (!heatmap) return;
    const span = document.createElement('span');
    span.className = `heatline ${type}`;
    // In a real editor integration this would position correctly
    heatmap.appendChild(span);
}

// Add basic toast functionality
function showToast(message) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = message;
    document.body.appendChild(t);
    setTimeout(()=>{
        t.classList.add('visible');
    },10);
    setTimeout(()=>{
        t.classList.remove('visible');
        setTimeout(()=>t.remove(),300);
    },3000);
}


