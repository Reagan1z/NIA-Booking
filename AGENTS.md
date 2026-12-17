# NIA Applicant Management System (NIA AAMS)

React + Vite + Tailwind CSS standard web application.

## Development Server

To run the development server locally in your default web browser:

```bash
npm run dev
```

- Local URL: http://localhost:5173
- Hot reload: Changes to source files are reflected immediately

## Build

```bash
npm run build
npm run preview
```

## Project Structure

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into `#root`
- `src/App.tsx` - Primary application component containing operations views and modals
- `src/index.css` - Global CSS styles and Tailwind CSS v4 import
- `index.html` - Standard HTML shell
- `package.json` - Project dependencies and scripts
- `vite.config.ts` - Clean Vite config with React and Tailwind CSS v4
