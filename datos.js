const FILM_DAYS = 60;
const CLEAR_MAX_CLOUD = 25;
const DEFAULT_STATION = { medellin: "inundacion", riohacha: "orilla", cerrejon: "suelo" };
const STAMP = { si: "Sigue", parcial: "A medias", no: "No corre" };

const territories = [
  {
    id: "riohacha",
    name: "Riohacha y la costa",
    region: "La Guajira",
    lat: 11.5444,
    lon: -72.9072,
    bbox: [-73.15, 11.4, -72.7, 11.7],
    window: 0.03, // medio lado del encuadre en grados (~6,5 km de lado), igual para todas las fotos
    marine: true,
    lead: "Costa seca, con menos nube que la montaña. Aquí se pueden seguir la orilla, el fuego y la vegetación rala. El mar aporta la ola de cada día. No es selva."
  },
  {
    id: "medellin",
    name: "Medellín y el Valle de Aburrá",
    region: "Diez municipios, de Caldas a Barbosa",
    lat: 6.2442,
    lon: -75.5812,
    bbox: [-75.72, 6.09, -75.45, 6.48],
    window: 0.03,
    marine: false,
    lead: "Valle estrecho, a unos 1.500 m, semanas enteras bajo nube. Lo que sí se sigue es la ladera, la lluvia sobre las quebradas y el suelo que se abre. No hay costa ni manglar."
  },
  {
    id: "cerrejon",
    name: "Cerrejón",
    region: "Albania, Barrancas y Hatonuevo",
    lat: 11.033968,
    lon: -72.662926,
    bbox: [-72.9, 10.9, -72.45, 11.2],
    window: 0.05, // ~11 km: entran los tajos y los botaderos
    marine: false,
    lead: "Tajo abierto de carbón en la cuenca del Ranchería, al sur de Riohacha. La foto muestra el hueco, los botaderos y el monte seco alrededor. No cuenta hectáreas ni toneladas."
  }
];

const stations = [
  {
    id: "bosque",
    title: "Bosque y rastrojo",
    signal: "Caída del verdor, o alerta de radar si hay nube",
    series: "lluvia",
    fits: {
      riohacha: {
        state: "si",
        text: "El paisaje es bosque seco y rastrojo, no selva. Si el verdor cae en plena sequía, puede ser sed y no tala: se cruza con la lluvia y con el fuego de ese día."
      },
      medellin: {
        state: "si",
        text: "Se sigue la ladera, no el centro ya construido: San Cristóbal, San Javier, Santa Elena, San Antonio de Prado, Palmitas, Copacabana, Girardota y Barbosa. Verdor que cae con fuego es quema. Verdor que cae sin fuego, con lluvia normal, es terreno abierto."
      },
      cerrejon: {
        state: "parcial",
        text: "Alrededor del tajo hay monte seco, no selva. Si el verdor cae junto al hueco puede ser descapote o sed: se cruza con la lluvia. La foto no mide hectáreas."
      }
    }
  },
  {
    id: "sequia",
    title: "Sed de la vegetación",
    signal: "Verdor por debajo de lo habitual en esa fecha",
    series: "temperatura",
    fits: {
      riohacha: {
        state: "si",
        text: "El pasto y el rastrojo se secan de verdad. La lluvia diaria separa una planta sedienta de una planta cortada."
      },
      medellin: {
        state: "parcial",
        text: "No es un desierto. Sirve para ver estrés en la ladera en las semanas menos lluviosas, a fin de año y en el veranillo de mitad de año. El agua que bebe la ciudad está en los embalses, en el panel de agua."
      },
      cerrejon: {
        state: "parcial",
        text: "La Guajira es seca. Sirve para ver si el monte alrededor está sediento. El tajo en sí ya es suelo pelado."
      }
    }
  },
  {
    id: "manglar",
    title: "Manglar",
    signal: "Verdor perdido en la franja salada",
    series: "ola",
    fits: {
      riohacha: {
        state: "parcial",
        text: "Frente a la ciudad la playa es abierta. El manglar está en lagunas, hacia Camarones y Los Flamencos, no como una cinta continua sobre el malecón."
      },
      medellin: {
        state: "no",
        text: "La ciudad está a unos 1.500 m, sin marea y sin manglar."
      },
      cerrejon: {
        state: "no",
        text: "El tajo está tierra adentro, en la cuenca del Ranchería, sin manglar."
      }
    }
  },
  {
    id: "agua",
    title: "Cuerpos de agua",
    signal: "Superficie de agua en cada imagen clara",
    series: "lluvia",
    fits: {
      riohacha: {
        state: "si",
        text: "Lagunas costeras y charcas de temporada. Si llueve y el agua no vuelve en la imagen siguiente, el faltante no es el aguacero de esa semana."
      },
      medellin: {
        state: "si",
        text: "Río Medellín, quebradas y Piedras Blancas, en Santa Elena. La Fe y Riogrande II surten la ciudad y quedan fuera de este rectángulo: Caldas a Barbosa no los cubre."
      },
      cerrejon: {
        state: "si",
        text: "En los tajos se ven charcas. El río Ranchería pasa por la cuenca. Esta foto no dice si el agua está sucia."
      }
    }
  },
  {
    id: "inundacion",
    title: "Inundación",
    signal: "Agua donde antes había suelo; el radar la ve con nube",
    series: "lluvia",
    fits: {
      riohacha: {
        state: "parcial",
        text: "Hay anegación en la costa baja y en los arroyos cuando cae un aguacero fuerte. No es un valle de quebradas."
      },
      medellin: {
        state: "si",
        text: "Es de lo más útil aquí. La Iguaná, La Presidenta, Santa Elena, La Hueso, Doña María, La García en Bello y La Ayurá en Envigado. El radar importa porque el valle pasa nublado y la foto óptica no sale."
      },
      cerrejon: {
        state: "no",
        text: "El tajo no es una zona de anegación. El agua quieta dentro del hueco se mira como cuerpo de agua."
      }
    }
  },
  {
    id: "cultivo",
    title: "Cultivo",
    signal: "Curva de verdor de la parcela en la temporada",
    series: "lluvia",
    fits: {
      riohacha: {
        state: "parcial",
        text: "Hay parcelas y pasto, no un cinturón agrícola. El verdor se puede seguir cuando el rectángulo baje a un lote."
      },
      medellin: {
        state: "parcial",
        text: "Huerta en Santa Elena, San Cristóbal y San Antonio de Prado, y cultivo en Barbosa y Girardota. El piso urbano del valle no es zona agrícola."
      },
      cerrejon: {
        state: "no",
        text: "El punto está en el tajo, no en una parcela."
      }
    }
  },
  {
    id: "suelo",
    title: "Suelo abierto",
    signal: "Tierra pelada o construcción donde había cobertura",
    series: "lluvia",
    fits: {
      riohacha: {
        state: "parcial",
        text: "Una obra grande, un patio de arena o un descapote se ven a 10 m. Un lote chico cabe en uno o dos píxeles."
      },
      medellin: {
        state: "si",
        text: "Expansión sobre la ladera, movimientos de tierra y canteras del valle. Si sube el suelo pelado y al lado baja el verdor, abrieron el cerro."
      },
      cerrejon: {
        state: "si",
        text: "El tajo es suelo abierto. La foto deja ver si el hueco y los botaderos cambian de forma. No cuenta hectáreas ni toneladas."
      }
    }
  },
  {
    id: "fuego",
    title: "Fuego",
    signal: "Punto de calor diario y cicatriz en la imagen siguiente",
    series: "lluvia",
    fits: {
      riohacha: {
        state: "si",
        text: "En la temporada seca las quemas son frecuentes. El punto de calor marca el día. La foto de después confirma qué se quemó. Falta conectar la clave gratis de NASA FIRMS."
      },
      medellin: {
        state: "si",
        text: "Quemas de ladera en las semanas menos lluviosas, más chicas que en La Guajira. Mismo cruce: calor ese día, suelo negro después. FIRMS todavía no está conectado."
      },
      cerrejon: {
        state: "parcial",
        text: "En el carbón a cielo abierto puede haber quema de manto. El punto de calor no está conectado. La foto no confirma un incendio."
      }
    }
  },
  {
    id: "orilla",
    title: "Orilla",
    signal: "Línea de arena cada vez que la imagen sale despejada",
    series: "ola",
    fits: {
      riohacha: {
        state: "si",
        text: "La orilla se mide con unos 10 a 15 m de error. La ola de cada día dice cuándo empujó el mar. Un retroceso de pocos metros no se distingue."
      },
      medellin: {
        state: "no",
        text: "No hay playa. El borde del río se sigue como inundación, no como erosión costera."
      },
      cerrejon: {
        state: "no",
        text: "No hay playa. La costa está en la pestaña de Riohacha."
      }
    }
  }
];

function bogotaKey(value) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(value));
}

function filmDays(count) {
  const keys = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(bogotaKey(now.getTime() - i * 86400000));
  }
  return keys;
}

function formatLong(key) {
  const parts = key.split("-").map(Number);
  const noonBogota = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 17, 0, 0));
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota"
  }).format(noonBogota);
}

function territoryById(id) {
  return territories.find(function (item) { return item.id === id; });
}

function stationById(id) {
  return stations.find(function (item) { return item.id === id; });
}
