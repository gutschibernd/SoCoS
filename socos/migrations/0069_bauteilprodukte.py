"""
Produkte je Bauteil und Sammelzeilen (Bernd, 2026-11-28).

Hersteller und Link wandern vom Bauteil an ein Produkt: Ein Bauteil hat jetzt
zwei, drei Produkte, die in Frage kommen, eines gewählt, mit Preis. Was am
Bauteil schon eingetragen war, wird zu seinem ersten, gewählten Produkt —
sonst ginge es mit dem Entfernen der Felder verloren.
"""

import django.core.validators
import django.db.models.deletion
import django.db.models.manager
from django.db import migrations, models


def hersteller_zum_produkt(apps, schema_editor):
    Bauteil = apps.get_model("socos", "Bauteil")
    Bauteilprodukt = apps.get_model("socos", "Bauteilprodukt")
    for teil in Bauteil.objects.exclude(hersteller="", link=""):
        Bauteilprodukt.objects.create(
            bauteil=teil, name=teil.hersteller or teil.name, hersteller=teil.hersteller,
            link=teil.link, gewaehlt=True,
        )


class Migration(migrations.Migration):

    dependencies = [
        ('socos', '0068_stueckliste'),
    ]

    operations = [
        migrations.AddField(
            model_name='bauteil',
            name='bestandteile',
            field=models.JSONField(blank=True, default=list, verbose_name='Bestandteile'),
        ),
        migrations.CreateModel(
            name='Bauteilprodukt',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('erstellt_am', models.DateTimeField(auto_now_add=True, verbose_name='erstellt am')),
                ('geaendert_am', models.DateTimeField(auto_now=True, verbose_name='geändert am')),
                ('geloescht_am', models.DateTimeField(blank=True, db_index=True, null=True, verbose_name='gelöscht am')),
                ('name', models.CharField(max_length=200, verbose_name='Name')),
                ('hersteller', models.CharField(blank=True, max_length=200, verbose_name='Hersteller')),
                ('link', models.URLField(blank=True, max_length=500, verbose_name='Link')),
                ('preis', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True, validators=[django.core.validators.MinValueValidator(0)], verbose_name='Preis je Stück')),
                ('notiz', models.CharField(blank=True, max_length=300, verbose_name='Notiz')),
                ('gewaehlt', models.BooleanField(default=False, verbose_name='Gewählt')),
                ('bauteil', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='produkte', to='socos.bauteil', verbose_name='Bauteil')),
            ],
            options={
                'verbose_name': 'Produkt eines Bauteils',
                'verbose_name_plural': 'Produkte von Bauteilen',
                'ordering': ['id'],
                'abstract': False,
                'base_manager_name': 'alle_objekte',
                'constraints': [models.UniqueConstraint(condition=models.Q(('geloescht_am__isnull', True), ('gewaehlt', True)), fields=('bauteil',), name='ein_gewaehltes_produkt_je_bauteil')],
            },
            managers=[
                ('objects', django.db.models.manager.Manager()),
                ('alle_objekte', django.db.models.manager.Manager()),
            ],
        ),
        migrations.RunPython(hersteller_zum_produkt, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name='bauteil',
            name='hersteller',
        ),
        migrations.RemoveField(
            model_name='bauteil',
            name='link',
        ),
    ]
