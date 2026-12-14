# TurnoYa con servidor. Los datos quedan en el volumen /datos.
FROM node:24-alpine
WORKDIR /app
COPY . .
ENV TY_DATOS=/datos HOST=0.0.0.0 PORT=8080 TZ=America/Bogota
RUN apk add --no-cache tzdata && mkdir -p /datos && chown node:node /datos
VOLUME /datos
USER node
EXPOSE 8080
CMD ["node", "servidor/servidor.js"]
