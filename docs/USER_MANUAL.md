# User Manual - Real-Time OCR AI Assistant

This manual guides you through installing, configuring, and operating the **Real-Time OCR AI Assistant** on Android devices and Web Browsers.

---

## 1. Android Application

The Android app is a camera-first application that scans physical text, parses questions, and solves them in real time.

### Installation & Launch
1. Build and install the APK on your Android device (minSdk 26 - Android 8.0 or higher).
2. Launch the **OCR Assistant** app.
3. Upon first launch, you will be prompted to grant **Camera Permission**. This is strictly required to scan text from books, papers, or external screens. Tap **Grant Permission**.

### Operating the Camera Scanner
- **Framing**: Frame the question or problem in the center of the camera viewport. You will see blue bounding boxes appear around detected text blocks.
- **Auto-Scan Mode (Recommended)**: By default, the app is in **Auto-Scan On** mode. When you hold the camera steady over a question for 1.5 seconds, the green stability indicator glows, and the app automatically solves the question.
- **Manual Scan Mode**: Toggle the chip to **Auto-Scan Off**. Point the camera at a question, review the captured text in the "Detected Context" box, and tap the **Solve Question** button.

### App Customization
Tap the **Settings (Gear)** icon in the top right to configure:
1. **Backend URL**: Change the server endpoint (e.g. `http://192.168.1.10:8000` for local servers, or your public Hugging Face Space URL).
2. **Bearer Token**: The secret authorization key matching your server's environment token.
3. **AI Provider**: Choose which model executes the answer generation (Gemini, OpenAI, Claude, or local Ollama).

---

## 2. Web Application

The Next.js web application provides an interactive desktop dashboard to scan images, check metrics, and review logs.

### Accessing the Web Dashboard
1. Open your browser and navigate to the web app address (default: `http://localhost:3000`).
2. Verify connection status: The top-right badge shows **Backend Active** (green) if the server is accessible.
3. If disconnected, click the **Settings** tab in the navbar, verify your **Backend API URL** and **Bearer Token**, and click **Save**.

### Uploading and Solving screenshots
1. On the **Scanner** tab, drag and drop a screenshot or image of a question into the dashed rectangle.
2. The image will render, and a glowing scanner overlay will animate while the backend extracts text.
3. Once OCR completes, the extracted text populates the text field, and the AI resolves the solution on the right panel.
4. You can edit the text inside the text field at any time and click **Query AI Assistant** to generate a revised solution.

### Reviewing Logs & Metrics
- Click the **History** tab to see previously scanned queries.
- Review analytics: average database query latency, cache hit percentages, and active models.
- Click any history item to expand and view the full question, answer, and provider information.
- Clear the cache database by clicking the **Clear Cache** button.
