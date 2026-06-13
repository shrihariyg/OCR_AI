# Contributing Guidelines

We welcome contributions to the **Real-Time OCR AI Assistant** project! Please follow these guidelines to ensure clean code, comprehensive tests, and stable releases.

---

## Code Standards

### Android Client
- Use **Kotlin** and follow the official Kotlin style guide.
- Adhere to **Clean Architecture** patterns, leveraging Jetpack Compose for UI components and Hilt for Dependency Injection.
- Do not make direct blocking network calls; leverage Kotlin Coroutines and flow streams on background dispatchers (`Dispatchers.IO`).

### FastAPI Backend
- Keep functions modular and strictly typed using **Pydantic** validation models.
- Structure business logic separately from routes (routers orchestrate, services compute, caching intercept).

### Next.js Frontend
- Write clean, declarative **TypeScript** interfaces.
- Leverage Tailwind utility structures and avoid bloated inline styling.

---

## Development Workflow

1. **Fork the Repository**: Create a personal fork of the repository on GitHub.
2. **Create a Feature Branch**:
   ```bash
   git checkout -b feature/amazing-feature
   ```
3. **Write Tests**: Ensure any backend modifications include a corresponding `pytest` file in the `tests/` directory.
4. **Format & Lint Code**:
   - Python: Run `black .` or check with `flake8`.
   - Android: Format using Ktlint inside Android Studio.
   - Next.js: Run `npm run lint`.
5. **Commit Changes**: Use conventional commit formatting:
   - `feat: add Google Claude provider support`
   - `fix: resolve crash on Android camera rotates`
   - `docs: update setup guidelines`
6. **Submit a Pull Request**: Push to your fork and create a PR targeting our `main` branch. Provide screenshots/recordings for any UI changes.

---

## Questions and Support

If you find a bug or have a suggestion, feel free to open a GitHub Issue detailing:
- The system/hardware version.
- Reproduction steps.
- Observed vs expected behaviors.
