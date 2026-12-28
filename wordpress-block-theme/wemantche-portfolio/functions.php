<?php
/**
 * Wemantche Portfolio FSE — Fonctions du thème de blocs.
 * Interface simple, rapide, sans plugin payant.
 *
 * @package wemantche-portfolio
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Configuration du thème de blocs (Full Site Editing).
 */
add_action( 'after_setup_theme', function () {
	add_theme_support( 'wp-block-styles' );
	add_theme_support( 'editor-styles' );
	add_theme_support( 'responsive-embeds' );
	add_editor_style( 'style.css' );

	// Désactive les motifs distants par défaut pour garder l'inserteur propre et rapide.
	remove_theme_support( 'core-block-patterns' );
} );

/**
 * Catégorie dédiée aux 6 motifs portfolio/CV verrouillés.
 */
add_action( 'init', function () {
	register_block_pattern_category(
		'wemantche-portfolio',
		array(
			'label'       => __( 'Portfolio & CV (Verrouillés)', 'wemantche-portfolio' ),
			'description' => __( 'Six sections prêtes à l’emploi : seuls les textes et les images sont modifiables.', 'wemantche-portfolio' ),
		)
	);
} );

/**
 * Verrouillage strict pour les utilisateurs non-administrateurs :
 * ils ne peuvent ni déverrouiller les blocs, ni casser le code HTML/mise en page.
 */
add_filter( 'block_editor_settings_all', function ( $settings, $context ) {
	$is_admin = current_user_can( 'manage_options' );

	if ( ! $is_admin ) {
		$settings['canLockBlocks'] = false;
		$settings['codeEditingEnabled'] = false;
		$settings['enableOpenverseMediaCategory'] = false;
	}

	// Désactive le répertoire de motifs en ligne pour accélérer l'éditeur.
	$settings['__experimentalBlockPatternCategories'] = $settings['__experimentalBlockPatternCategories'] ?? array();

	return $settings;
}, 10, 2 );

/**
 * Chargement léger de la feuille de style du thème.
 */
add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style(
		'wemantche-portfolio-style',
		get_stylesheet_uri(),
		array(),
		wp_get_theme()->get( 'Version' )
	);
} );
