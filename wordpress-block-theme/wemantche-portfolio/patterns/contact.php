<?php
/**
 * Title: Contact (Verrouillé)
 * Slug: wemantche-portfolio/contact
 * Categories: wemantche-portfolio
 * Description: Bloc final de prise de contact avec e-mail, téléphone, ville et bouton d'action. Mise en page verrouillée.
 */
?>
<!-- wp:group {"anchor":"contact","className":"wemantche-locked-section","lock":{"move":true,"remove":true},"templateLock":"contentOnly","layout":{"type":"constrained","wideSize":"1160px"},"style":{"spacing":{"padding":{"top":"var:preset|spacing|7","bottom":"var:preset|spacing|7","left":"var:preset|spacing|4","right":"var:preset|spacing|4"}}},"backgroundColor":"ink","textColor":"surface"} -->
<div id="contact" class="wp-block-group wemantche-locked-section has-surface-color has-ink-background-color has-text-color has-background" style="padding-top:var(--wp--preset--spacing--7);padding-right:var(--wp--preset--spacing--4);padding-bottom:var(--wp--preset--spacing--7);padding-left:var(--wp--preset--spacing--4)">
	<!-- wp:heading {"level":2,"fontSize":"xl","textColor":"surface"} -->
	<h2 class="wp-block-heading has-surface-color has-text-color has-xl-font-size">Discutons de votre projet</h2>
	<!-- /wp:heading -->
	<!-- wp:paragraph {"fontSize":"lg"} -->
	<p class="has-lg-font-size">Écrivez-moi pour un poste, une mission freelance ou une collaboration.</p>
	<!-- /wp:paragraph -->
	<!-- wp:paragraph {"fontSize":"base"} -->
	<p class="has-base-font-size">E-mail : contact@exemple.com · Ville : Paris / Remote</p>
	<!-- /wp:paragraph -->
	<!-- wp:buttons -->
	<div class="wp-block-buttons">
		<!-- wp:button -->
		<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="mailto:contact@exemple.com">Envoyer un e-mail</a></div>
		<!-- /wp:button -->
	</div>
	<!-- /wp:buttons -->
</div>
<!-- /wp:group -->
