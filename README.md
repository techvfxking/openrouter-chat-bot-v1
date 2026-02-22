# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
# OpenRouter Chat Bot v1

A modern, real-time streaming chatbot built with React, TypeScript, and the OpenRouter API. Features a beautiful, responsive UI with real-time message streaming and support for markdown rendering.

## Features

✨ **Real-time Streaming**: See responses as they're being generated
🎨 **Modern UI**: Beautiful gradient design with smooth animations
📱 **Mobile Responsive**: Fully optimized for all device sizes
♾️ **Conversation Memory**: Maintains context across multiple messages
📝 **Markdown Support**: Renders formatted text, code blocks, and more
⚡ **Fast & Responsive**: Built with React, TypeScript, and Vite

## Prerequisites

- Node.js 18+ 
- An OpenRouter API key (get one at https://openrouter.ai)

## Setup

1. **Clone or download the project**

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**

Create a `.env` file in the root directory (copy from `.env.example`):
```bash
VITE_OPENROUTER_API_KEY=sk-or-v1-your-actual-api-key-here
```

4. **Start the development server**
```bash
npm run dev
```

The application will open at `http://localhost:5173`

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint to check code quality

## Architecture

### Main Components

- **Chatbot.tsx**: Main component handling all chat logic
  - Real-time streaming with OpenRouter SDK
  - Message history management
  - Error handling and fallbacks

- **MessageBubble**: Renders individual messages with markdown support

### Styling

- **index.css**: Modern, mobile-first CSS with:
  - Gradient backgrounds and smooth animations
  - Responsive breakpoints for all device sizes
  - Custom scrollbar styling
  - Accessible color contrast ratios

## How It Works

1. User types a message and sends it
2. Message is added to the conversation history
3. Component calls OpenRouter API with streaming enabled
4. Response is streamed in real-time to the UI
5. Content is rendered with markdown support
6. Typing cursor animates while streaming

## Technology Stack

- **Frontend Framework**: React 19 with TypeScript
- **Build Tool**: Vite
- **API Client**: OpenRouter SDK
- **Markdown Parser**: marked
- **Styling**: Modern CSS with gradients and animations
- **Type Safety**: TypeScript with strict mode

## Customization

### Change the AI Model

Edit [Chatbot.tsx](src/Chatbot.tsx#L49) and update:
```typescript
const stream = await openRouter.chat.send({
  model: 'openai/gpt-4o', // Change this to any OpenRouter model
  messages: conversationMessages.map(m => ({
    role: m.role,
    content: m.content,
  })),
  stream: true,
});
```

### Customize Colors and Styling

Edit [index.css](src/index.css) to modify:
- Gradient colors (search for `#667eea` and `#764ba2`)
- Message bubble styling
- Animation timings
- Mobile breakpoints

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Performance Tips

- The component uses React hooks for optimal re-renders
- Streaming response is updated in real-time without full page reload
- CSS animations are GPU-accelerated for smooth performance

## Troubleshooting

**API Key not working**
- Verify your key is correct in `.env`
- Check API quota at https://openrouter.ai

**Build fails**
- Clear `node_modules` and reinstall: `rm -rf node_modules && npm install`
- Check Node.js version: `node --version` (should be 18+)

**Streaming not working**
- Ensure your OpenRouter account has API access
- Check network tab in DevTools for API errors
- Verify the model name is correct and available

## License

MIT

## Support

For issues with OpenRouter API, visit: https://openrouter.ai/docs
