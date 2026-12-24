<div align="center">

<img src="docs/assets/banner.svg" alt="Pi Monitor: self-hosted command center for your Raspberry Pi" width="100%">

<br><br>

[![License: MIT](https://img.shields.io/badge/license-MIT-00d6a0?style=flat-square)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-20232a?style=flat-square&logo=react)
![Raspberry Pi](https://img.shields.io/badge/Raspberry_Pi-c51a4a?style=flat-square&logo=raspberrypi&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ed?style=flat-square&logo=docker&logoColor=white)

**Watch and control your Raspberry Pi from the browser. Nothing to install on the Pi: it only needs SSH.**

[Quick start](#-quick-start) · [Screenshots](#-screenshots) · [Configuration](#%EF%B8%8F-configuration) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

<img src="docs/assets/demo.gif" alt="Logging in and moving through the dashboard, processes, websites, network and controls pages" width="90%">

</div>

## ✨ Features

- 📊 **Live metrics:** CPU, temperature, memory, disk and network, refreshed every 2 seconds
- ⚙️ **Processes:** search what's running and kill what shouldn't be
- 🧩 **Services:** start, stop and restart systemd services
- 🌐 **Website checks:** see whether your sites are up and how fast they respond
- 🔌 **Network:** traffic graphs and open connections
- 🔔 **Discord alerts:** get a message when a threshold is crossed, even with the browser closed
- ⏻ **Power:** reboot or shut down remotely

## 🚀 Quick start

You need [Docker](https://docs.docker.com/get-docker/) with Compose.

```bash
git clone https://github.com/TechieGeekee/pi-monitor-dashboard.git
cd pi-monitor-dashboard
cp .env.example .env
```

Open `.env` and set `ADMIN_PASSWORD` and `SESSION_SECRET` (generate one with `openssl rand -hex 32`). Then:

```bash
docker compose up -d --build
```

Open **http://localhost:5000** and log in as `admin`.

> [!TIP]
> No Pi at hand? Set `DEMO_MODE=true` in `.env` to explore with simulated data.

### Connect your Pi

1. On the Pi, enable SSH: `sudo systemctl enable --now ssh`
2. In the dashboard, open **Settings** and enter the Pi's address, username, and password or private key.
3. Click **Save Configuration**, then **Connect**.

Running Docker on the Pi itself? Use `host.docker.internal` as the address.

<details>
<summary><b>Service and power controls need passwordless sudo</b></summary>

<br>

Monitoring works without it. To use the controls, run `sudo visudo -f /etc/sudoers.d/pi-monitor` on the Pi and add this line, replacing `pi` with your username:

```
pi ALL=(root) NOPASSWD: /usr/bin/systemctl, /usr/sbin/shutdown, /usr/sbin/reboot
```

`systemctl` with sudo is powerful, so only do this for a user you trust with root access. Killing processes works only for those owned by the SSH user.

</details>

<details>
<summary><b>Run without Docker</b></summary>

<br>

You need Node.js 20.12+ and PostgreSQL. Create a database, set `DATABASE_URL` in `.env`, then:

```bash
npm install
npm run build
npm start
```

Tables are created on first start. To monitor the machine it runs on without SSH, set `LOCAL_MODE=true`.

</details>

## 📸 Screenshots

Taken in demo mode, with simulated data.

| Dashboard | Processes |
| :---: | :---: |
| <img src="docs/assets/dashboard.png" alt="Dashboard with metric cards and charts"> | <img src="docs/assets/processes.png" alt="Searchable process list"> |
| **Websites** | **Network** |
| <img src="docs/assets/websites.png" alt="Website status cards"> | <img src="docs/assets/network.png" alt="Network traffic graph and connections"> |
| **Controls** | **Settings** |
| <img src="docs/assets/controls.png" alt="Power and service controls"> | <img src="docs/assets/settings.png" alt="SSH connection settings"> |

## ⚙️ Configuration

Set these in `.env`:

| Variable | Default | What it does |
| --- | --- | --- |
| `ADMIN_PASSWORD` | required | Dashboard password, 8+ characters |
| `SESSION_SECRET` | required | Signs sessions and encrypts saved SSH credentials |
| `DATABASE_URL` | set by Compose | PostgreSQL connection |
| `ADMIN_USERNAME` | `admin` | Dashboard username |
| `PORT` | `5000` | Port to serve on |
| `DEMO_MODE` | `false` | Simulated data, no Pi needed |
| `LOCAL_MODE` | `false` | Monitor this machine without SSH (not for Docker) |
| `TRUST_PROXY` | `false` | Set to `true` behind an HTTPS reverse proxy |

## 🏗️ How it works

```mermaid
flowchart LR
    B[Browser<br>React + Recharts] -->|REST API| S[Express server]
    S -->|SSH| P[Raspberry Pi]
    S --> D[(PostgreSQL)]
    S -->|alerts| W[Discord]
    S -->|uptime checks| U[Your websites]
```

The server runs ordinary Linux commands over a single SSH connection and parses the output.

## 🔒 Security

This app can power off your Pi, so keep it on your home network or behind a VPN. [SECURITY.md](SECURITY.md) covers how credentials are stored and the known limitations.

## 📄 License

[MIT](LICENSE) © TechieGeekee
