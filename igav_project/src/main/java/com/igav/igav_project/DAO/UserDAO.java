package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.User.User;
import java.util.List;
import java.util.Optional;

/**
 * Patron DAO para la administracion y autenticacion de usuarios del sistema.
 *
 * @author IGAV Development Team
 */
public interface UserDAO {
    Optional<User> findById(Long id);
    Optional<User> findByEmail(String email);
    List<User> findAll();
    User save(User user);
    
}