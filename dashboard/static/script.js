document.addEventListener("DOMContentLoaded", () => {
    // UI Elements
    const inputText = document.getElementById("input-text");
    const charCount = document.getElementById("char-count");
    const wordCount = document.getElementById("word-count");
    const clearBtn = document.getElementById("clear-btn");
    const analyzeBtn = document.getElementById("analyze-btn");

    const loadHumanBtn = document.getElementById("load-human-btn");
    const loadAiBtn = document.getElementById("load-ai-btn");

    const placeholderView = document.getElementById("placeholder-view");
    const resultsView = document.getElementById("results-view");
    const loadingView = document.getElementById("loading-view");

    // Gauge Elements
    const gaugeProgress = document.getElementById("gauge-progress");
    const gaugePercentage = document.getElementById("gauge-percentage");
    const verdictBanner = document.getElementById("verdict-banner");
    const verdictText = document.getElementById("verdict-text");

    // Stats
    const statTotalSentences = document.getElementById("stat-total-sentences");
    const statAiRatio = document.getElementById("stat-ai-ratio");

    // Chart SVG
    const svgChart = document.getElementById("svg-probability-chart");

    // Visualizer Elements
    const visualizerSection = document.getElementById("visualizer-section");
    const highlightedContainer = document.getElementById("highlighted-text-container");
    const inspectorCard = document.getElementById("inspector-card");
    const inspectorBadge = document.getElementById("inspector-badge");
    const inspectorText = document.getElementById("inspector-text");
    const inspectorClose = document.getElementById("inspector-close");

    // Preset Sample Text Corpus
    const SAMPLES = {
        human: "Trump considered a show business career but instead, to be closer to home, enrolled at Fordham University in 1964. After two years, he transferred to the Wharton School of the University of Pennsylvania, graduating in May 1968 with a Bachelor of Science in Economics.",
        ai: "Donald Trump initially anticipated a career in show business, but in 1964 he enrolled at Fordham University to stay closer to his home. Following a two-year period, he transferred to the Wharton School of the University of Pennsylvania, where he completed his studies in May 1968, graduating with a Bachelor of Science degree in Economics."
    };

    // Helper to update counters
    function updateCounters() {
        const text = inputText.value;
        charCount.textContent = text.length;
        
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        wordCount.textContent = words;
    }

    // Word and Character Counter listener
    inputText.addEventListener("input", updateCounters);

    // Load Samples Trigger
    loadHumanBtn.addEventListener("click", () => {
        inputText.value = SAMPLES.human;
        updateCounters();
        resetView();
    });

    loadAiBtn.addEventListener("click", () => {
        inputText.value = SAMPLES.ai;
        updateCounters();
        resetView();
    });

    // Clear Button
    clearBtn.addEventListener("click", () => {
        inputText.value = "";
        charCount.textContent = "0";
        wordCount.textContent = "0";
        resetView();
    });

    // Reset View to Placeholder
    function resetView() {
        placeholderView.classList.remove("hidden");
        resultsView.classList.add("hidden");
        loadingView.classList.add("hidden");
        visualizerSection.classList.add("hidden");
        inspectorCard.classList.add("hidden");
        highlightedContainer.innerHTML = "";
    }

    // Trigger Analysis
    analyzeBtn.addEventListener("click", async () => {
        const text = inputText.value.trim();
        if (!text) {
            alert("Please paste some text in the sandbox or load a sample first.");
            return;
        }

        // Enter loading state
        placeholderView.classList.add("hidden");
        resultsView.classList.add("hidden");
        loadingView.classList.remove("hidden");
        visualizerSection.classList.add("hidden");
        inspectorCard.classList.add("hidden");

        try {
            const response = await fetch("/api/analyze", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ text })
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.detail || "Server inference error.");
            }

            const data = await response.json();
            displayResults(data);
        } catch (error) {
            alert(`Analysis failed: ${error.message}`);
            resetView();
        }
    });

    // Render Dial Gauge SVG Animation
    function animateGauge(probability) {
        // Base circumference is 251.2 (for R=40)
        const circumference = 251.2;
        const offset = circumference * (1 - probability);
        
        // Trigger style transition
        gaugeProgress.style.strokeDashoffset = offset;

        // Animate percentage text
        let startVal = 0;
        const targetVal = Math.round(probability * 100);
        const duration = 1000; // 1s
        const steps = 30;
        const stepTime = duration / steps;
        
        const counter = setInterval(() => {
            if (startVal >= targetVal) {
                gaugePercentage.textContent = `${targetVal}%`;
                clearInterval(counter);
            } else {
                startVal += Math.ceil((targetVal - startVal) / 4) || 1;
                if (startVal > targetVal) startVal = targetVal;
                gaugePercentage.textContent = `${startVal}%`;
            }
        }, stepTime);

        // Interpolate colors: Green (0%) -> Orange (50%) -> Red (100%)
        let color = "";
        if (probability < 0.35) {
            color = "#10b981"; // Emerald green
        } else if (probability < 0.65) {
            color = "#f59e0b"; // Warm Amber
        } else {
            color = "#ef4444"; // Electric Red
        }
        
        gaugeProgress.style.stroke = color;
        gaugePercentage.style.color = color;
    }

    // Dynamic SVG Neon Line Chart generator
    function drawProbabilityChart(sentences) {
        // Clear previous paths but preserve defs
        const defs = svgChart.querySelector("defs");
        svgChart.innerHTML = "";
        svgChart.appendChild(defs);

        const totalS = sentences.length;
        if (totalS === 0) return;

        // 1. Setup Neon Line Gradients dynamically
        const lineGrad = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
        lineGrad.setAttribute("id", "line-grad-glow");
        lineGrad.setAttribute("x1", "0%");
        lineGrad.setAttribute("y1", "0%");
        lineGrad.setAttribute("x2", "100%");
        lineGrad.setAttribute("y2", "0%");
        
        const stop1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        stop1.setAttribute("offset", "0%");
        stop1.setAttribute("stop-color", "#8b5cf6"); // Purple
        
        const stop2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        stop2.setAttribute("offset", "100%");
        stop2.setAttribute("stop-color", "#06b6d4"); // Cyan
        
        lineGrad.appendChild(stop1);
        lineGrad.appendChild(stop2);
        defs.appendChild(lineGrad);

        // 2. Compute Coordinates
        // SVG Viewbox: width = 100, height = 30
        const points = [];
        for (let i = 0; i < totalS; i++) {
            const x = totalS > 1 ? (i / (totalS - 1)) * 94 + 3 : 50;
            const p = sentences[i].probability;
            // Map p (0 to 1) to Y (26 to 4) (leaving 4px margin top and bottom)
            const y = 26 - (p * 22);
            points.push({ x, y, sentence: sentences[i], index: i });
        }

        // Draw horizontal grid lines
        const gridY = [4, 15, 26]; // Top, Mid, Bottom
        gridY.forEach(y => {
            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("x1", "0");
            line.setAttribute("y1", y);
            line.setAttribute("x2", "100");
            line.setAttribute("y2", y);
            line.setAttribute("class", "chart-grid-line");
            svgChart.appendChild(line);
        });

        // 3. Create SVG Area path (under the line)
        let areaPathD = `M ${points[0].x} 28 `;
        points.forEach(pt => {
            areaPathD += `L ${pt.x} ${pt.y} `;
        });
        areaPathD += `L ${points[points.length - 1].x} 28 Z`;

        const areaPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        areaPath.setAttribute("d", areaPathD);
        areaPath.setAttribute("class", "chart-path-area");
        svgChart.appendChild(areaPath);

        // 4. Create SVG Line path
        let linePathD = `M ${points[0].x} ${points[0].y} `;
        for (let i = 1; i < points.length; i++) {
            linePathD += `L ${points[i].x} ${points[i].y} `;
        }

        const linePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        linePath.setAttribute("d", linePathD);
        linePath.setAttribute("class", "chart-path-line");
        svgChart.appendChild(linePath);

        // 5. Draw Glowing Markers/Circles at each data point
        points.forEach(pt => {
            const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            circle.setAttribute("cx", pt.x);
            circle.setAttribute("cy", pt.y);
            circle.setAttribute("class", "chart-dot-marker");
            
            // Add click interaction to trigger the highlighter span corresponding to this point
            circle.addEventListener("click", () => {
                const targetSpan = document.getElementById(`sentence-span-${pt.index}`);
                if (targetSpan) {
                    targetSpan.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    targetSpan.click();
                }
            });

            svgChart.appendChild(circle);
        });
    }

    // Displays returned analysis payload
    function displayResults(data) {
        loadingView.classList.add("hidden");
        resultsView.classList.remove("hidden");
        visualizerSection.classList.remove("hidden");

        const prob = data.overall_probability;
        
        // 1. Animate circular gauge
        animateGauge(prob);

        // 2. Verdict Banner updates
        verdictBanner.className = "verdict-banner";
        if (prob < 0.35) {
            verdictBanner.classList.add("verdict-banner-human");
            verdictText.innerHTML = "<strong>🟢 Highly Human-Written</strong> (Verified authentic)";
        } else if (prob < 0.65) {
            verdictBanner.classList.add("verdict-banner-slop-warn");
            verdictText.innerHTML = "<strong>🟡 Suspicious / Mixed</strong> (Potential AI edit)";
        } else {
            verdictBanner.classList.add("verdict-banner-ai");
            verdictText.innerHTML = "<strong>🚨 Highly AI-Generated</strong> (Likely slop)";
        }

        // 3. Stats Card updates
        const totalS = data.sentences.length;
        statTotalSentences.textContent = totalS;

        const aiCount = data.sentences.filter(s => s.is_ai).length;
        const ratio = totalS > 0 ? Math.round((aiCount / totalS) * 100) : 0;
        statAiRatio.textContent = `${ratio}%`;

        // 4. Draw sentence probability profile chart
        drawProbabilityChart(data.sentences);

        // 5. Render interactive Highlighted Sentences
        highlightedContainer.innerHTML = "";
        
        data.sentences.forEach((s, idx) => {
            const span = document.createElement("span");
            span.textContent = s.text + " ";
            span.className = "sentence-span";
            span.id = `sentence-span-${idx}`;
            
            // Assign class based on sentence authenticity
            if (s.is_ai) {
                span.classList.add("span-ai");
            } else {
                span.classList.add("span-human");
            }

            // Interactive inspection events
            span.addEventListener("click", () => {
                // Highlight active span
                document.querySelectorAll(".sentence-span").forEach(el => el.classList.remove("span-active"));
                span.classList.add("span-active");

                // Display detailed inspector
                showInspector(s);
            });

            highlightedContainer.appendChild(span);
        });
    }

    // Highlight Inspector Card Details
    function showInspector(sentence) {
        inspectorCard.classList.remove("hidden");
        inspectorText.textContent = `"${sentence.text}"`;
        
        const confidence = (sentence.probability * 100).toFixed(1);
        inspectorBadge.className = "inspector-badge";
        
        if (sentence.is_ai) {
            inspectorBadge.classList.add("badge-ai");
            inspectorBadge.textContent = `AI Prob: ${confidence}%`;
        } else {
            inspectorBadge.classList.add("badge-human");
            inspectorBadge.textContent = `Human Prob: ${(100 - confidence).toFixed(1)}%`;
        }
    }

    // Inspector Close trigger
    inspectorClose.addEventListener("click", () => {
        inspectorCard.classList.add("hidden");
        document.querySelectorAll(".sentence-span").forEach(el => el.classList.remove("span-active"));
    });
});
