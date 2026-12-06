package com.igav.igav_project.Config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Configuracion central para habilitar la ejecucion automatizada de tareas programadas (Cron Jobs)
 * mediante Spring Scheduling. Puede desactivarse mediante {@code igav.scheduling.enabled=false}
 * en entornos de pruebas unitarias.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "igav.scheduling.enabled", havingValue = "true", matchIfMissing = true)
public class SchedulingConfig {
}
