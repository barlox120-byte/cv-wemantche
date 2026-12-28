<?php
/**
 * Title: Projets (Verrouillé)
 * Slug: wemantche-portfolio/projects
 * Categories: wemantche-portfolio
 * Description: Sélection de deux réalisations avec image, catégorie, titre et résumé. Mise en page verrouillée.
 */
?>
<!-- wp:group {"anchor":"projets","className":"wemantche-locked-section","lock":{"move":true,"remove":true},"templateLock":"contentOnly","layout":{"type":"constrained","wideSize":"1160px"},"style":{"spacing":{"padding":{"top":"var:preset|spacing|6","bottom":"var:preset|spacing|6","left":"var:preset|spacing|4","right":"var:preset|spacing|4"}}},"backgroundColor":"surface"} -->
<div id="projets" class="wp-block-group wemantche-locked-section has-surface-background-color has-background" style="padding-top:var(--wp--preset--spacing--6);padding-right:var(--wp--preset--spacing--4);padding-bottom:var(--wp--preset--spacing--6);padding-left:var(--wp--preset--spacing--4)">
	<!-- wp:heading {"level":2,"fontSize":"xl"} -->
	<h2 class="wp-block-heading has-xl-font-size">Projets sélectionnés</h2>
	<!-- /wp:heading -->
	<!-- wp:columns {"style":{"spacing":{"blockGap":{"left":"var:preset|spacing|4"}}}} -->
	<div class="wp-block-columns">
		<!-- wp:column {"className":"wemantche-project-card"} -->
		<div class="wp-block-column wemantche-project-card">
			<!-- wp:image {"sizeSlug":"large"} -->
			<figure class="wp-block-image size-large"><img src="https://placehold.co/720x460/EAF2F8/0B1F33?text=Projet+01" alt="Aperçu du projet 1"/></figure>
			<!-- /wp:image -->
			<!-- wp:group {"style":{"spacing":{"padding":{"top":"var:preset|spacing|3","right":"var:preset|spacing|3","bottom":"var:preset|spacing|4","left":"var:preset|spacing|3"}}}} -->
			<div class="wp-block-group" style="padding-top:var(--wp--preset--spacing--3);padding-right:var(--wp--preset--spacing--3);padding-bottom:var(--wp--preset--spacing--4);padding-left:var(--wp--preset--spacing--3)">
				<!-- wp:paragraph {"fontSize":"xs","textColor":"accent"} -->
				<p class="has-accent-color has-text-color has-xs-font-size">Application Web</p>
				<!-- /wp:paragraph -->
				<!-- wp:heading {"level":3,"fontSize":"lg"} -->
				<h3 class="wp-block-heading has-lg-font-size">Refonte d’un outil SaaS</h3>
				<!-- /wp:heading -->
				<!-- wp:paragraph {"fontSize":"sm","textColor":"muted"} -->
				<p class="has-muted-color has-text-color has-sm-font-size">Simplification du parcours utilisateur et amélioration de la vitesse de chargement.</p>
				<!-- /wp:paragraph -->
			</div>
			<!-- /wp:group -->
		</div>
		<!-- /wp:column -->
		<!-- wp:column {"className":"wemantche-project-card"} -->
		<div class="wp-block-column wemantche-project-card">
			<!-- wp:image {"sizeSlug":"large"} -->
			<figure class="wp-block-image size-large"><img src="https://placehold.co/720x460/DCE7F0/0B1F33?text=Projet+02" alt="Aperçu du projet 2"/></figure>
			<!-- /wp:image -->
			<!-- wp:group {"style":{"spacing":{"padding":{"top":"var:preset|spacing|3","right":"var:preset|spacing|3","bottom":"var:preset|spacing|4","left":"var:preset|spacing|3"}}}} -->
			<div class="wp-block-group" style="padding-top:var(--wp--preset--spacing--3);padding-right:var(--wp--preset--spacing--3);padding-bottom:var(--wp--preset--spacing--4);padding-left:var(--wp--preset--spacing--3)">
				<!-- wp:paragraph {"fontSize":"xs","textColor":"accent"} -->
				<p class="has-accent-color has-text-color has-xs-font-size">Site Éditorial</p>
				<!-- /wp:paragraph -->
				<!-- wp:heading {"level":3,"fontSize":"lg"} -->
				<h3 class="wp-block-heading has-lg-font-size">Plateforme média rapide</h3>
				<!-- /wp:heading -->
				<!-- wp:paragraph {"fontSize":"sm","textColor":"muted"} -->
				<p class="has-muted-color has-text-color has-sm-font-size">Architecture de contenu claire, SEO technique et édition par blocs verrouillés.</p>
				<!-- /wp:paragraph -->
			</div>
			<!-- /wp:group -->
		</div>
		<!-- /wp:column -->
	</div>
	<!-- /wp:columns -->
</div>
<!-- /wp:group -->
