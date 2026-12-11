// src/components/map/utils/leafletHtml.ts
import { TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_OPCOES_CELULAR, TILE_URL } from './tiles';
export function buildLeafletHtml(): string {
    return `
  <!doctype html>
  <html>
  <head>
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
    />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="" />
    <style>
      html, body, #map {
        height: 100%;
        margin: 0;
        padding: 0;
        background: #ffffff;
      }
      body { overflow: hidden; }
      .leaflet-container { width: 100%; height: 100%; background: #f5f5f5; }
      .motorista-icon { background: transparent; border: none; }
      .onibus-icon { background: transparent; border: none; }
      .parada-icon { background: transparent; border: none; }
  
      #error-msg {
        display: none;
        position: absolute;
        inset: 0;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        background: #f5f5f5;
        font-family: sans-serif;
        color: #64748B;
        font-size: 14px;
        text-align: center;
        padding: 16px;
      }
      #error-msg.visible { display: flex; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <div id="error-msg">
      <span style="font-size:32px">🗺️</span>
      <p style="margin:8px 0 4px">Mapa indisponível</p>
      <small>Tente novamente em instantes</small>
    </div>
  
    <script>
      function postMessage(payload) {
        try {
          window.ReactNativeWebView &&
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        } catch (e) {}
      }
  
      function showError() {
        document.getElementById('map').style.display = 'none';
        document.getElementById('error-msg').classList.add('visible');
        postMessage({ type: 'mapError' });
      }
  
      var loadTimeout = setTimeout(function() {
        if (typeof L === 'undefined') showError();
      }, 8000);
    </script>
  
    <script
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
      onerror="clearTimeout(loadTimeout); showError();"
    ></script>
  
    <script>
      (function () {
        if (typeof L === 'undefined') return;
        clearTimeout(loadTimeout);
  
        function escaparHtml(texto) {
          return String(texto).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
          });
        }

        const BuskaMap = {
          mapInstance: null,
          userMarker: null,
          destMarker: null,
          permitirSeguir: true,
          seguindo: true,
          programatico: false,
          routeLine: null,
          stopMarkers: [],
          enquadrou: false,
          margemTopo: 0,
          margemBase: 0,
          ultimosMarcadores: [],
  
          init() {
            if (this.mapInstance) return;
  
            this.mapInstance = L.map('map', {
              zoomControl: false,
              preferCanvas: false,
            }).setView([-23.55, -46.63], 13);

            L.control.zoom({ position: 'topright' }).addTo(this.mapInstance);
  
            L.tileLayer('${TILE_URL}', {
              attribution: '${TILE_ATTRIBUTION}',
              maxZoom: ${TILE_MAX_ZOOM},
              ...${JSON.stringify(TILE_OPCOES_CELULAR)},
            }).addTo(this.mapInstance);
  
            // Arrastar ou dar zoom para de seguir o ônibus; o botão Minha posição religa.
            var self = this;
            var parar = function () {
              if (!self.seguindo) return;
              self.seguindo = false;
              postMessage({ type: 'seguir', valor: false });
            };
            this.mapInstance.on('dragstart', parar);
            this.mapInstance.on('zoomstart', function () { if (!self.programatico) parar(); });

            postMessage({ type: 'mapReady' });
          },
  
          setDestination(lat, lng) {
            if (!this.mapInstance) return;
            const latLng = L.latLng(lat, lng);
  
            if (this.destMarker) {
              this.destMarker.setLatLng(latLng);
            } else {
              const icon = L.divIcon({
                className: 'onibus-icon',
                html: '<div style="width:46px;height:46px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.4);font-size:30px;line-height:46px;text-align:center;">&#128652;</div>',
                iconSize: [46, 46],
                iconAnchor: [23, 23],
              });
              this.destMarker = L.marker(latLng, { icon }).addTo(this.mapInstance);
            }

            if (this.seguindo) {
              this.programatico = true;
              this.mapInstance.setView(latLng, this.mapInstance.getZoom(), { animate: false });
              this.programatico = false;
            }
          },
  
          clearDestination() {
            if (this.mapInstance && this.destMarker) {
              this.mapInstance.removeLayer(this.destMarker);
              this.destMarker = null;
            }
          },
  
          setUserMarker(lat, lng) {
            if (!this.mapInstance) return;
            const latLng = L.latLng(lat, lng);
  
            if (this.userMarker) {
              this.userMarker.setLatLng(latLng);
              return;
            }
  
            const icon = L.divIcon({
              className: 'motorista-icon',
              html: '<div style="width:16px;height:16px;background:#2196F3;border:3px solid white;border-radius:50%;box-shadow:0 0 5px rgba(0,0,0,0.5);"></div>',
            });
  
            this.userMarker = L.marker(latLng, {
              icon,
              zIndexOffset: 1000,
            }).addTo(this.mapInstance);
          },
  
          clearUserMarker() {
            if (this.mapInstance && this.userMarker) {
              this.mapInstance.removeLayer(this.userMarker);
              this.userMarker = null;
            }
          },
  
          // Cada marcador chega pronto do app (ver marcadoresParadas.js): posição, HTML, tamanho e popup.
          setMarcadores(marcadores) {
            if (!this.mapInstance) return;

            (this.stopMarkers || []).forEach(function (m) {
              BuskaMap.mapInstance.removeLayer(m);
            });
            this.stopMarkers = [];

            if (!Array.isArray(marcadores) || !marcadores.length) return;

            marcadores.forEach(function (m) {
              var icon = L.divIcon({
                className: 'parada-icon',
                html: m.html,
                iconSize: [m.tamanho, m.tamanho],
                iconAnchor: [m.tamanho / 2, m.tamanho / 2],
              });
              var marcador = L.marker([m.latitude, m.longitude], { icon })
                .addTo(BuskaMap.mapInstance);
              // Popup em vez de tooltip: tooltip depende de passar o mouse, que
              // não existe em tela de toque.
              marcador.bindPopup(m.popup, { closeButton: false, offset: [0, -6] });
              BuskaMap.stopMarkers.push(marcador);
            });

            // Enquadra as paradas desenhadas na primeira vez e quando a quantidade muda
            // (ver todas, escolha de pontos). Sem isso o mapa abre no zoom 13, que mostra
            // 7 km, e uma rota de 600 m vira um borrão.
            this.ultimosMarcadores = marcadores;
            if (this.enquadrou !== marcadores.length && marcadores.length > 1) {
              this.enquadrar();
              this.enquadrou = marcadores.length;
            }
          },

          // Enquadra as paradas na faixa visível, entre o cabeçalho e o painel que cobrem o mapa.
          enquadrar() {
            var lista = this.ultimosMarcadores;
            if (!this.mapInstance || lista.length < 2) return;
            // O enquadramento é do app, não um gesto do aluno: não pode parar de seguir o ônibus.
            this.programatico = true;
            this.mapInstance.fitBounds(
              lista.map(function (m) { return [m.latitude, m.longitude]; }),
              {
                paddingTopLeft: [40, 40 + this.margemTopo],
                paddingBottomRight: [84, 40 + this.margemBase],
                animate: false,
              }
            );
            this.programatico = false;
          },

          setMargins(topo, base) {
            // O Leaflet cria uma faixa por canto: .leaflet-top vem em left e
            // right, e .leaflet-bottom também. Mexer só na primeira deixa a
            // atribuição escondida atrás do painel.
            var ajustar = function (seletor, prop, valor) {
              var faixas = document.querySelectorAll(seletor);
              for (var i = 0; i < faixas.length; i++) faixas[i].style[prop] = valor + 'px';
            };
            ajustar('.leaflet-top', 'marginTop', topo + 8);
            ajustar('.leaflet-bottom', 'marginBottom', base + 4);
            // Faixas novas: reenquadra as paradas para nenhuma ficar embaixo delas.
            var mudou = this.margemTopo !== topo || this.margemBase !== base;
            this.margemTopo = topo;
            this.margemBase = base;
            if (mudou && this.enquadrou) this.enquadrar();
          },

          setRoute(coords) {
            if (!this.mapInstance) return;
  
            if (this.routeLine) {
              this.mapInstance.removeLayer(this.routeLine);
              this.routeLine = null;
            }
  
            if (!Array.isArray(coords) || coords.length < 2) return;
  
            const latLngs = coords.map(function (coord) {
              return [coord.latitude, coord.longitude];
            });
  
            this.routeLine = L.polyline(latLngs, {
              color: '#007bff',
              weight: 6,
              opacity: 0.8,
            }).addTo(this.mapInstance);
          },
  
          clearRoute() {
            if (this.mapInstance && this.routeLine) {
              this.mapInstance.removeLayer(this.routeLine);
              this.routeLine = null;
            }
          },
  
          fitToCoordinates(coords) {
            if (!this.mapInstance || !Array.isArray(coords) || coords.length < 2) return;
  
            const latLngs = coords.map(function (coord) {
              return [coord.latitude, coord.longitude];
            });
  
            this.mapInstance.fitBounds(latLngs, { padding: [30, 30] });
          },
        };
  
        window.BuskaMap = BuskaMap;
  
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () {
                BuskaMap.init();
            });
        } else {
            BuskaMap.init();
        }
      })();
    </script>
  </body>
  </html>
    `;
  }