package com.igav.igav_project.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.common.cache.Cache;
import com.google.common.cache.CacheBuilder;
import com.igav.igav_project.DTO.DocumentLookupResponseDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Shared.ValueObjects.Address;
import com.igav.igav_project.Repository.ClientRepository;
import org.apache.commons.lang3.StringUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

/**
 * Servicio de consulta rápida de DNI (RENIEC) y RUC (SUNAT) con soporte multi-proveedor y caché Guava.
 * Prioriza clientes ya registrados en la base local y luego consulta proveedores externos gratuitos.
 */
@Service
public class DocumentLookupService {

    private static final Logger log = LoggerFactory.getLogger(DocumentLookupService.class);

    private final ClientRepository clientRepository;
    private final ObjectMapper objectMapper;
    private final String provider;
    private final String token;
    private final HttpClient httpClient;

    private final Cache<String, DocumentLookupResponseDTO> lookupCache = CacheBuilder.newBuilder()
            .expireAfterWrite(24, TimeUnit.HOURS)
            .maximumSize(2000)
            .build();

    public DocumentLookupService(
            ClientRepository clientRepository,
            ObjectMapper objectMapper,
            @Value("${app.lookup.provider:decolecta}") String provider,
            @Value("${app.lookup.token:}") String token
    ) {
        this.clientRepository = clientRepository;
        this.objectMapper = objectMapper;
        this.provider = provider != null ? provider.trim().toLowerCase(Locale.ROOT) : "decolecta";
        this.token = token != null ? token.trim() : "";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(6))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    @Transactional(readOnly = true)
    public DocumentLookupResponseDTO lookup(String rawType, String rawNumber) {
        String tipo = rawType != null ? rawType.trim().toUpperCase(Locale.ROOT) : "DNI";
        String numero = rawNumber != null ? rawNumber.replaceAll("\\D", "") : "";

        if (!"DNI".equals(tipo) && !"RUC".equals(tipo)) {
            throw new IllegalArgumentException("La consulta automática está disponible solo para DNI (8 dígitos) y RUC (11 dígitos).");
        }
        if ("DNI".equals(tipo) && numero.length() != 8) {
            throw new IllegalArgumentException("El DNI debe tener exactamente 8 dígitos numéricos.");
        }
        if ("RUC".equals(tipo) && numero.length() != 11) {
            throw new IllegalArgumentException("El RUC debe tener exactamente 11 dígitos numéricos.");
        }

        // 1. Revisar base de datos local primero (cero latencia externa y evita duplicados)
        Optional<Client> localMatch = clientRepository.findAll().stream()
                .filter(c -> c.getDocumentoIdentidad() != null
                        && numero.equals(c.getDocumentoIdentidad().numero()))
                .findFirst();
        if (localMatch.isPresent()) {
            Client c = localMatch.get();
            Address addr = c.getAddress();
            String dir = addr != null
                    ? joinNonBlank(addr.calle(), addr.distrito(), addr.departamento())
                    : "";
            return new DocumentLookupResponseDTO(
                    true,
                    true,
                    c.getId(),
                    c.getDocumentoIdentidad().tipo().name(),
                    numero,
                    StringUtils.defaultString(c.getNombres()),
                    StringUtils.defaultString(c.getApellidos()),
                    StringUtils.defaultIfBlank(c.getNombreCompleto(), (StringUtils.defaultString(c.getNombres()) + " " + StringUtils.defaultString(c.getApellidos())).trim()),
                    dir,
                    StringUtils.defaultString(c.getEmail()),
                    StringUtils.defaultString(c.getTelefono()),
                    "",
                    "",
                    "BASE_LOCAL"
            );
        }

        // 2. Revisar caché en memoria Guava
        String cacheKey = tipo + ":" + numero;
        DocumentLookupResponseDTO cached = lookupCache.getIfPresent(cacheKey);
        if (cached != null) {
            return cached;
        }

        // 3. Consultar APIs externas gratuitas de Perú (con o sin token)
        DocumentLookupResponseDTO externalResult = queryExternalProviders(tipo, numero);
        if (externalResult != null && externalResult.found()) {
            lookupCache.put(cacheKey, externalResult);
            return externalResult;
        }

        throw new ResourceNotFoundException(
                "No se encontraron datos automáticos para el " + tipo + " " + numero
                        + ". Puedes ingresar los datos manualmente o configurar PERU_API_TOKEN."
        );
    }

    private DocumentLookupResponseDTO queryExternalProviders(String tipo, String numero) {
        if (!token.isBlank()) {
            if ("apisperu".equals(provider)) {
                String url = "DNI".equals(tipo)
                        ? "https://dniruc.apisperu.com/api/v1/dni/" + numero + "?token=" + token
                        : "https://dniruc.apisperu.com/api/v1/ruc/" + numero + "?token=" + token;
                DocumentLookupResponseDTO res = fetchAndParse(url, null, tipo, numero, "APIS_PERU");
                if (res != null) return res;
            } else {
                String decolectaUrl = "DNI".equals(tipo)
                        ? "https://api.decolecta.com/v1/reniec/dni?numero=" + numero
                        : "https://api.decolecta.com/v1/sunat/ruc?numero=" + numero;
                DocumentLookupResponseDTO res = fetchAndParse(decolectaUrl, token, tipo, numero, "DECOLECTA");
                if (res != null) return res;

                String apisNetV2Url = "DNI".equals(tipo)
                        ? "https://api.apis.net.pe/v2/reniec/dni?numero=" + numero
                        : "https://api.apis.net.pe/v2/sunat/ruc?numero=" + numero;
                res = fetchAndParse(apisNetV2Url, token, tipo, numero, "APIS_NET_PE");
                if (res != null) return res;
            }
        }

        // Respaldo público gratuito sin token (apis.net.pe v1)
        String publicV1Url = "DNI".equals(tipo)
                ? "https://api.apis.net.pe/v1/dni?numero=" + numero
                : "https://api.apis.net.pe/v1/ruc?numero=" + numero;
        return fetchAndParse(publicV1Url, null, tipo, numero, "APIS_NET_PE");
    }

    private DocumentLookupResponseDTO fetchAndParse(
            String url,
            String bearerToken,
            String tipo,
            String numero,
            String source
    ) {
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .header("Accept", "application/json")
                    .GET();
            if (bearerToken != null && !bearerToken.isBlank()) {
                builder.header("Authorization", "Bearer " + bearerToken);
            }

            HttpResponse<String> response = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200 && response.body() != null && !response.body().isBlank()) {
                JsonNode json = objectMapper.readTree(response.body());
                return parseExternalPayload(tipo, numero, json, source);
            }
            log.debug("Proveedor {} respondió HTTP {} para {} {}", source, response.statusCode(), tipo, numero);
        } catch (Exception ex) {
            log.warn("Error consultando proveedor {} para {} {}: {}", source, tipo, numero, ex.getMessage());
        }
        return null;
    }

    DocumentLookupResponseDTO parseExternalPayload(String tipo, String numero, JsonNode json, String source) {
        if (json == null || json.isNull()) {
            return null;
        }
        if (json.has("success") && !json.get("success").asBoolean(true)) {
            return null;
        }
        if (json.has("error") && !json.get("error").asText("").isBlank()) {
            return null;
        }

        if ("DNI".equals(tipo)) {
            String rawNombres = firstText(json, "nombres", "first_name", "name");
            String rawApPaterno = firstText(json, "apellidoPaterno", "first_last_name", "ape_paterno");
            String rawApMaterno = firstText(json, "apellidoMaterno", "second_last_name", "ape_materno");
            String rawFull = firstText(json, "nombreCompleto", "nombre", "full_name");

            String nombres = toTitleCase(rawNombres);
            String apellidos = toTitleCase((rawApPaterno + " " + rawApMaterno).trim());

            if (nombres.isBlank() && apellidos.isBlank() && !rawFull.isBlank()) {
                String cleanFull = toTitleCase(rawFull);
                String[] parts = cleanFull.split("\\s+");
                if (parts.length >= 3) {
                    apellidos = (parts[0] + " " + parts[1]).trim();
                    nombres = String.join(" ", java.util.Arrays.copyOfRange(parts, 2, parts.length));
                } else {
                    nombres = cleanFull;
                }
            }

            if (nombres.isBlank() && apellidos.isBlank()) {
                return null;
            }

            String nombreCompleto = (nombres + " " + apellidos).trim();
            String direccion = toTitleCase(joinNonBlank(
                    firstText(json, "direccion", "address"),
                    firstText(json, "distrito"),
                    firstText(json, "provincia"),
                    firstText(json, "departamento")
            ));

            return new DocumentLookupResponseDTO(
                    true,
                    false,
                    null,
                    "DNI",
                    numero,
                    nombres,
                    apellidos,
                    nombreCompleto,
                    direccion,
                    "",
                    "",
                    "",
                    "",
                    source
            );
        }

        // RUC (SUNAT)
        String razSocial = firstText(json, "razonSocial", "nombre_o_razon_social", "nombre", "nombreCompleto");
        if (razSocial.isBlank()) {
            return null;
        }
        String formattedRazSocial = formatCompanyName(razSocial);
        String direccion = toTitleCase(joinNonBlank(
                firstText(json, "direccion", "domicilioFiscal"),
                firstText(json, "distrito"),
                firstText(json, "provincia"),
                firstText(json, "departamento")
        ));
        String estado = firstText(json, "estado");
        String condicion = firstText(json, "condicion");

        return new DocumentLookupResponseDTO(
                true,
                false,
                null,
                "RUC",
                numero,
                formattedRazSocial,
                "RUC",
                formattedRazSocial,
                direccion,
                "",
                "",
                estado,
                condicion,
                source
        );
    }

    private String firstText(JsonNode node, String... keys) {
        for (String key : keys) {
            JsonNode val = node.get(key);
            if (val != null && !val.isNull()) {
                String s = val.asText("").trim();
                if (!s.isBlank() && !"-".equals(s) && !"null".equalsIgnoreCase(s)) {
                    return s;
                }
            }
        }
        return "";
    }

    private String joinNonBlank(String... parts) {
        List<String> valid = new ArrayList<>();
        for (String p : parts) {
            if (p != null && !p.isBlank() && !"-".equals(p.trim())) {
                valid.add(p.trim());
            }
        }
        return String.join(", ", valid);
    }

    private String toTitleCase(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String[] words = input.trim().toLowerCase(Locale.ROOT).split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String w : words) {
            if (w.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(Character.toUpperCase(w.charAt(0)));
            if (w.length() > 1) {
                sb.append(w.substring(1));
            }
        }
        return sb.toString();
    }

    private String formatCompanyName(String input) {
        String titled = toTitleCase(input);
        return titled
                .replaceAll("\\bS\\.a\\.c\\.", "S.A.C.")
                .replaceAll("\\bSac\\b", "S.A.C.")
                .replaceAll("\\bE\\.i\\.r\\.l\\.", "E.I.R.L.")
                .replaceAll("\\bEirl\\b", "E.I.R.L.")
                .replaceAll("\\bS\\.r\\.l\\.", "S.R.L.")
                .replaceAll("\\bS\\.a\\.", "S.A.");
    }
}
