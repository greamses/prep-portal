extends Node
# The app's fixed entry point. Mount the newest verified update pack first,
# then load the game, so every script and asset comes from the update when
# one is installed. Keep this file tiny: an update cannot replace it.
const Updates=preload("res://updates.gd")

func _ready():
	var updates=Updates.new()
	add_child(updates)
	var live=OS.has_feature("android")
	var updated=updates.mount() if live else false
	var game=load("res://world.tscn").instantiate()
	game.set_meta("updated",updated)
	game.set_meta("updates",updates)
	add_child(game)
	if live: updates.check()
